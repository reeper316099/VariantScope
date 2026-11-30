package main

// Self-test mode (VARIANTSCOPE_SELFTEST=1, automated tests only). After the page loads, Go makes
// the page try to leave the app (window.open, a link click, a location change) and checks it is
// still on the app's own page afterwards. Results are printed as "[selftest] name: value" and the
// app exits with code 0 (all passed) or 1. Outside self-test mode SelfTestReport does nothing.

import (
	"context"
	"fmt"
	"os"
	"strings"
	"sync"
	"time"

	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// Collects the page's reports until it says "done".
type selfTest struct {
	mu      sync.Mutex
	results map[string]string
	done    chan struct{}
	once    sync.Once
}

var selfTestState = &selfTest{results: map[string]string{}, done: make(chan struct{})}

// Reports whether this run is a self-test.
func selfTestEnabled() bool { return os.Getenv("VARIANTSCOPE_SELFTEST") == "1" }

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

// Runs the self-test once the page is ready, then quits with the result.
func (a *App) runSelfTest(ctx context.Context) {
	if !selfTestEnabled() {
		return
	}
	go func() {
		wruntime.WindowExecJS(ctx, navigationScript)
		ok := true
		select {
		case <-selfTestState.done:
		case <-time.After(20 * time.Second):
			// A page that navigated away can no longer report, so silence means it left the app.
			fmt.Println("[selftest] FAIL: no report within 20 s (did the page navigate away?)")
			ok = false
		}
		ok = selfTestState.check() && ok
		if ok {
			fmt.Println("[selftest] PASS")
			os.Exit(0)
		}
		fmt.Println("[selftest] FAIL")
		os.Exit(1)
	}()
}

// Checks the collected reports: no new window, and still on the starting page after each try.
func (s *selfTest) check() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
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
