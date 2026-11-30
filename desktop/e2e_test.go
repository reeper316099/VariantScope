package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Without VARIANTSCOPE_E2E=1 the hooks do nothing, even if the other variables are set.
func TestE2EHooksOffByDefault(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("VARIANTSCOPE_E2E", "")
	t.Setenv("VARIANTSCOPE_E2E_SAVE_DIR", dir)
	t.Setenv("VARIANTSCOPE_E2E_OPENED_LOG", filepath.Join(dir, "opened.txt"))
	a := NewApp(t.TempDir(), "test")
	a.menu()
	if a.E2EMenu() != nil || a.E2EClickMenu("Export CSV") {
		t.Fatal("menu hooks answered outside end-to-end tests")
	}
	// No window context here, so a real save cannot happen; the hook must not write either.
	_ = a.SaveFile("csv", "x.csv", "a,b", false)
	_ = a.OpenExternal("https://github.com/reeper316099/VariantScope")
	if entries, _ := os.ReadDir(dir); len(entries) != 0 {
		t.Fatalf("hooks wrote files while switched off: %v", entries)
	}
}

// With the switch on: the menu is listed with shortcuts, saves go to the chosen folder (or are
// cancelled), and links are recorded instead of opened (only allowlisted ones).
func TestE2EHooksOn(t *testing.T) {
	dir := t.TempDir()
	log := filepath.Join(dir, "opened.txt")
	t.Setenv("VARIANTSCOPE_E2E", "1")
	t.Setenv("VARIANTSCOPE_E2E_SAVE_DIR", dir)
	t.Setenv("VARIANTSCOPE_E2E_OPENED_LOG", log)
	a := NewApp(t.TempDir(), "test")
	a.menu()
	shortcuts := map[string]string{}
	for _, e := range a.E2EMenu() {
		shortcuts[e.Label] = e.Accelerator
	}
	if shortcuts["Export CSV"] != "CmdOrCtrl+E" || shortcuts["Focus Search"] != "CmdOrCtrl+K" || shortcuts["Toggle Dark Mode"] != "CmdOrCtrl+D" {
		t.Fatalf("shortcuts: %v", shortcuts)
	}
	if a.E2EClickMenu("No such item") {
		t.Fatal("a missing item was clicked")
	}
	if r := a.SaveFile("csv", "TP53 variants", "a,b", false); !r.OK || r.Name != "TP53_variants.csv" {
		t.Fatalf("save: %+v", r)
	}
	if raw, _ := os.ReadFile(filepath.Join(dir, "TP53_variants.csv")); string(raw) != "a,b" {
		t.Fatalf("saved content %q", raw)
	}
	t.Setenv("VARIANTSCOPE_E2E_SAVE_DIR", "cancel")
	if r := a.SaveFile("csv", "x", "a", false); r.OK || !r.Canceled {
		t.Fatalf("cancel: %+v", r)
	}
	a.OpenExternal("https://example.org/")
	a.OpenExternal("https://github.com/reeper316099/VariantScope")
	if raw, _ := os.ReadFile(log); strings.TrimSpace(string(raw)) != "https://github.com/reeper316099/VariantScope" {
		t.Fatalf("opened log %q", raw)
	}
}
