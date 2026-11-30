package main

// The functions the page can call. Wails exposes each exported method of App to the page as
// window.go.main.App.<Name>; bridge/wails-bridge.js wraps them as window.api, the same six
// functions the Electron preload gave the shared UI. Wails only accepts these calls from the
// app's own page (it checks the origin), and each method re-checks its arguments here.

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	goruntime "runtime"
	"sync"

	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/options"
	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// App holds what the bound methods need: the data folder, the saved-data cache and the window.
type App struct {
	ctx       context.Context
	version   string
	dataDir   string
	cache     *DiskCache
	fetcher   *Fetcher
	prefs     *Preferences
	builtMenu *menu.Menu
	benchOnce sync.Once
}

// Creates the app state for a data folder.
func NewApp(dataDir, version string) *App {
	cache := NewDiskCache(filepath.Join(dataDir, "api-cache"))
	userAgent := "VariantScope/" + version + " (+https://github.com/reeper316099/VariantScope)"
	return &App{version: version, dataDir: dataDir, cache: cache, fetcher: NewFetcher(cache, userAgent, nil),
		prefs: LoadPreferences(dataDir)}
}

// Called by Wails once the window exists; keeps the context needed for dialogs and events.
func (a *App) startup(ctx context.Context) { a.ctx = ctx }

// A second copy of the app was started with the same data folder: show this window instead.
func (a *App) onSecondInstance(options.SecondInstanceData) {
	if a.ctx == nil || os.Getenv("VARIANTSCOPE_BACKGROUND") == "1" {
		return
	}
	wruntime.WindowUnminimise(a.ctx)
	wruntime.Show(a.ctx)
}

// Benchmark mode only (VARIANTSCOPE_BENCH=1): prints one line when the home page first asks for
// its saved data, so scripts/bench-desktop.mjs times startup the same way as for Electron.
func (a *App) reportBenchReady() {
	if os.Getenv("VARIANTSCOPE_BENCH") != "1" {
		return
	}
	a.benchOnce.Do(func() { fmt.Println("[bench] ready") })
}

// FetchJSON fetches an allowlisted API address for the page (or serves the saved copy); the
// answer has the same shape as the Electron app's.
func (a *App) FetchJSON(url string, opts FetchOptions) FetchResult {
	return a.fetcher.Fetch(url, opts)
}

// SetPreference saves one of the page's small items (the saved-genes list, folders, theme...);
// false if it was refused (bad name or too large).
func (a *App) SetPreference(key, value string) bool { return a.prefs.Set(key, value) }

// RemovePreference deletes one of the page's small items.
func (a *App) RemovePreference(key string) bool { return a.prefs.Remove(key) }

// ListCache returns how much is saved per gene: [{group, bytes, entries}] (for the home page).
func (a *App) ListCache() []GroupSize {
	a.reportBenchReady()
	return a.cache.ListGroups()
}

// DeleteCache deletes the saved data of some genes (up to 100 valid gene tags), or of all genes
// when all is true. Returns how many files were removed (0 if the request was not valid).
func (a *App) DeleteCache(all bool, groups []string) int {
	if !all {
		if len(groups) == 0 || len(groups) > 100 {
			return 0
		}
		for _, g := range groups {
			if !isValidGroup(g) {
				return 0
			}
		}
	}
	removed, _ := a.cache.DeleteGroups(all, groups)
	return removed
}

// AppInfo is what the About line on the page shows.
type AppInfo struct {
	Name     string `json:"name"`
	Version  string `json:"version"`
	Platform string `json:"platform"`
	Arch     string `json:"arch"`
}

// GetAppInfo returns the app name, version and system, using Electron's platform names
// ("darwin", "win32", "linux") so the page shows the same text as before.
func (a *App) GetAppInfo() AppInfo {
	platform := goruntime.GOOS
	if platform == "windows" {
		platform = "win32"
	}
	return AppInfo{Name: "VariantScope", Version: a.version, Platform: platform, Arch: goruntime.GOARCH}
}
