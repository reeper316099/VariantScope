package main

// Self-test mode (automated tests only), chosen with VARIANTSCOPE_SELFTEST:
//   - "nav" (or "1"): the page tries to leave the app (window.open, a link click, a location
//     change); it must still be on the app's own page afterwards.
//   - "gene": the page searches VARIANTSCOPE_SELFTEST_GENE (default TP53) with real data and
//     reports how long it took; every panel must end "ready".
// Results are printed as "[selftest] name: value" and the app exits with code 0 (passed) or 1.
// Outside self-test mode SelfTestReport does nothing.

import (
	"context"
	_ "embed"
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"
	"time"

	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// The gene timing script, also used by scripts/bench-gene.mjs (which timed Electron the same way).
//
//go:embed selftest/gene.js
var geneScript string

// Collects the page's reports until it says "done".
type selfTest struct {
	mu      sync.Mutex
	results map[string]string
	done    chan struct{}
	once    sync.Once
}

var selfTestState = &selfTest{results: map[string]string{}, done: make(chan struct{})}

// Returns which self-test runs ("nav", "gene"), or "" outside self-test mode.
func selfTestMode() string {
	switch os.Getenv("VARIANTSCOPE_SELFTEST") {
	case "1", "nav":
		return "nav"
	case "gene":
		return "gene"
	}
	return ""
}

// Reports whether this run is a self-test.
func selfTestEnabled() bool { return selfTestMode() != "" }

// The script the page runs. It only reports what happened; Go decides pass or fail.
const navigationScript = `(async () => {
  const report = (name, value) => window.go.main.App.SelfTestReport(name, String(value));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await report('start', location.href);
  const win = window.open('https://example.org/');
  await report('window-open', win === null ? 'blocked' : 'opened');
  const link = Object.assign(document.createElement('a'), { href: 'https://example.org/' });
  document.body.append(link);
  link.click();
  await wait(1500);
  await report('after-link', location.href);
  location.href = 'https://example.org/';
  await wait(1500);
  await report('after-location', location.href);
  await report('done', 'yes');
})();`

// Makes sure the self-test starts only once, even if the page reports "ready" more than once.
var selfTestStarted sync.Once

// Runs the self-test once the page is ready, then quits with the result.
func (a *App) runSelfTest(ctx context.Context) {
	if !selfTestEnabled() {
		return
	}
	first := false
	selfTestStarted.Do(func() { first = true })
	if !first {
		fmt.Println("[selftest] note: the page reported ready again (ignored)")
		return
	}
	mode := selfTestMode()
	// Every self-test first reports which saved items the page received from preferences.json.
	keys := "window.go.main.App.SelfTestReport('preferences', (window.api?.preferences?.keys() ?? []).sort().join(','));\n"
	script, limit := keys+navigationScript, 20*time.Second
	if mode == "gene" {
		gene := os.Getenv("VARIANTSCOPE_SELFTEST_GENE")
		if gene == "" {
			gene = "TP53"
		}
		name, _ := json.Marshal(gene)
		script = keys + "window.go.main.App.SelfTestReport('alive', location.href + ' readyState=' + document.readyState + ' env=' + (document.getElementById('env-label')?.textContent ?? '?') + ' welcomeHidden=' + document.getElementById('welcome')?.hidden);\n" +
			// Progress every 5 s (panel states and the banner), so a stuck run shows where it stopped.
			"setInterval(() => window.go.main.App.SelfTestReport('progress', [...document.querySelectorAll('[data-panel]')].map((p) => p.dataset.state).join(',') + ' | ' + (document.getElementById('banners')?.textContent ?? '').slice(0, 160)), 5000);\n" +
			"window.addEventListener('unhandledrejection', (e) => window.go.main.App.SelfTestReport('js-error', String(e.reason)));\n" +
			"window.__vsGene = " + string(name) + ";\n" +
			"window.__vsReport = (n, v) => window.go.main.App.SelfTestReport(n, v);\n" + geneScript
		limit = 240 * time.Second
	}
	go func() {
		wruntime.WindowExecJS(ctx, script)
		ok := true
		select {
		case <-selfTestState.done:
		case <-time.After(limit):
			// A page that navigated away can no longer report, so silence means it left the app.
			fmt.Printf("[selftest] FAIL: no final report within %v (did the page navigate away or stall?)\n", limit)
			ok = false
		}
		ok = selfTestState.check(mode) && ok
		if mode == "gene" {
			// The searched gene must have reached the saved-genes list in preferences.json
			// (page -> bridge -> Go -> file). Writes are asynchronous, so allow a moment.
			gene := os.Getenv("VARIANTSCOPE_SELFTEST_GENE")
			if gene == "" {
				gene = "TP53"
			}
			saved := false
			for i := 0; i < 20 && !saved; i++ {
				saved = strings.Contains(LoadPreferences(a.dataDir).items["vs:library"], `"`+gene+`"`)
				if !saved {
					time.Sleep(100 * time.Millisecond)
				}
			}
			fmt.Printf("[selftest] saved-list-has-gene: %v\n", saved)
			ok = ok && saved
		}
		if ok {
			fmt.Println("[selftest] PASS")
			os.Exit(0)
		}
		fmt.Println("[selftest] FAIL")
		os.Exit(1)
	}()
}

// Checks the collected reports for the test that ran.
func (s *selfTest) check(mode string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if mode == "gene" {
		// Every panel must have finished as "ready" (data shown), with no timeout.
		var states map[string]string
		if s.results["error"] != "" || json.Unmarshal([]byte(s.results["states"]), &states) != nil || len(states) == 0 {
			return false
		}
		for _, state := range states {
			if state != "ready" {
				return false
			}
		}
		return true
	}
	// Navigation: no new window, and still on the starting page after each try.
	start := s.results["start"]
	ok := start != "" && !strings.HasPrefix(start, "https://example.org")
	ok = ok && s.results["window-open"] == "blocked"
	ok = ok && s.results["after-link"] == start
	ok = ok && s.results["after-location"] == start
	return ok
}

// SelfTestReport receives one result from the page (ignored unless in self-test mode).
func (a *App) SelfTestReport(name, value string) {
	if !selfTestEnabled() {
		return
	}
	fmt.Printf("[selftest] %s: %s\n", name, value)
	selfTestState.mu.Lock()
	selfTestState.results[name] = value
	selfTestState.mu.Unlock()
	if name == "done" {
		selfTestState.once.Do(func() { close(selfTestState.done) })
	}
}
