package main

// Remembers the window's size (and whether it was maximised) in <data folder>/window-state.json,
// the same file the Electron app uses. Electron also stored the position; the Go app reads only
// the size, so the two can share the file.

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"

	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// WindowState is what is saved between launches.
type WindowState struct {
	Width     int  `json:"width"`
	Height    int  `json:"height"`
	Maximized bool `json:"maximized"`
}

// The size used when nothing (or nothing sensible) was saved.
var defaultWindow = WindowState{Width: 1280, Height: 800}

// Reads the saved size, keeping it between the minimum window size and a sane maximum.
func loadWindowState(dataDir string) WindowState {
	raw, err := os.ReadFile(filepath.Join(dataDir, "window-state.json"))
	if err != nil {
		return defaultWindow
	}
	var s WindowState
	if json.Unmarshal(raw, &s) != nil || s.Width < 1000 || s.Height < 700 || s.Width > 10000 || s.Height > 10000 {
		return WindowState{Width: defaultWindow.Width, Height: defaultWindow.Height, Maximized: s.Maximized}
	}
	return s
}

// Saves the window's current size before it closes (never stops the window from closing).
func (a *App) beforeClose(ctx context.Context) bool {
	if os.Getenv("VARIANTSCOPE_BACKGROUND") != "1" {
		w, h := wruntime.WindowGetSize(ctx)
		s := WindowState{Width: w, Height: h, Maximized: wruntime.WindowIsMaximised(ctx)}
		if data, err := json.Marshal(s); err == nil {
			_ = os.MkdirAll(a.dataDir, 0o755)
			_ = os.WriteFile(filepath.Join(a.dataDir, "window-state.json"), data, 0o644)
		}
	}
	return false
}
