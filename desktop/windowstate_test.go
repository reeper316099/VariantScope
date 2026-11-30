package main

import (
	"os"
	"path/filepath"
	"testing"
)

// Saved sizes are used; Electron's file (with x and y) is read; nonsense falls back to 1280x800.
func TestLoadWindowState(t *testing.T) {
	dir := t.TempDir()
	if got := loadWindowState(dir); got != defaultWindow {
		t.Fatalf("missing file: %+v", got)
	}
	write := func(s string) { _ = os.WriteFile(filepath.Join(dir, "window-state.json"), []byte(s), 0o644) }
	write(`{"x":10,"y":20,"width":1440,"height":900,"maximized":true}`) // as Electron writes it
	if got := loadWindowState(dir); got != (WindowState{1440, 900, true}) {
		t.Fatalf("electron file: %+v", got)
	}
	write(`{"width":50,"height":99999}`)
	if got := loadWindowState(dir); got != defaultWindow {
		t.Fatalf("nonsense size: %+v", got)
	}
}
