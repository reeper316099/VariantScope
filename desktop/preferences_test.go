package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Items survive a restart; the page script contains them as JSON.
func TestPreferencesPersist(t *testing.T) {
	dir := t.TempDir()
	p := LoadPreferences(dir)
	if !p.Set("vs:library", `{"value":["TP53"]}`) || !p.Set("vs:theme", `"dark"`) {
		t.Fatal("valid items were refused")
	}
	again := LoadPreferences(dir)
	if again.items["vs:library"] != `{"value":["TP53"]}` || len(again.items) != 2 {
		t.Fatalf("after reload: %+v", again.items)
	}
	script := string(again.Script())
	if !strings.HasPrefix(script, "window.__vsPreferences = {") || !strings.Contains(script, `TP53`) {
		t.Fatalf("script: %s", script)
	}
	if !again.Remove("vs:theme") || len(LoadPreferences(dir).items) != 1 {
		t.Fatal("remove did not persist")
	}
}

// Names outside "vs:", saved API responses and oversized items are refused.
func TestPreferencesRefuseBadItems(t *testing.T) {
	p := LoadPreferences(t.TempDir())
	for _, key := range []string{"theme", "vs:", "vs:http:TP53:GET", "vs:../x", "other:library"} {
		if p.Set(key, "1") {
			t.Errorf("%q was accepted", key)
		}
	}
	if p.Set("vs:big", strings.Repeat("a", maxPreferenceBytes+1)) {
		t.Error("an item over 1 MB was accepted")
	}
	for i := 0; i < 5; i++ {
		p.Set("vs:part"+string(rune('a'+i)), strings.Repeat("a", maxPreferenceBytes))
	}
	if p.Set("vs:onemore", strings.Repeat("a", 1000)) {
		t.Error("the 5 MB total was exceeded")
	}
}

// A broken or hand-edited file is cleaned on load instead of trusted.
func TestPreferencesLoadIgnoresBadFile(t *testing.T) {
	dir := t.TempDir()
	_ = os.WriteFile(filepath.Join(dir, "preferences.json"), []byte("{not json"), 0o644)
	if len(LoadPreferences(dir).items) != 0 {
		t.Fatal("broken file should load as empty")
	}
	raw, _ := json.Marshal(map[string]string{"vs:library": "x", "evil": "y", "vs:http:A:GET": "z"})
	_ = os.WriteFile(filepath.Join(dir, "preferences.json"), raw, 0o644)
	if got := LoadPreferences(dir).items; len(got) != 1 || got["vs:library"] != "x" {
		t.Fatalf("got %+v", got)
	}
}

// The page script is valid JSON after the prefix, even with quotes and script-like text.
func TestPreferencesScriptEscapes(t *testing.T) {
	p := LoadPreferences(t.TempDir())
	p.Set("vs:recent", `"</script><script>alert(1)</script>"`)
	script := string(p.Script())
	body := strings.TrimSuffix(strings.TrimPrefix(script, "window.__vsPreferences = "), ";\n")
	var back map[string]string
	if err := json.Unmarshal([]byte(body), &back); err != nil || back["vs:recent"] == "" {
		t.Fatalf("not valid JSON: %v (%s)", err, script)
	}
	if strings.Contains(script, "</script>") {
		t.Fatal("script-closing text should be escaped")
	}
}
