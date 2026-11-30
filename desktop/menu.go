package main

// The application menu, the same items as the Electron app (electron/menu.js). Menu actions reach
// the page as a "vs:menu" event with a fixed name, never with user data.

import (
	"context"
	goruntime "runtime"

	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

const repoURL = "https://github.com/reeper316099/VariantScope"

// Tells the page about a menu action (one of its fixed action names).
func (a *App) send(action string) {
	if a.ctx != nil {
		wruntime.EventsEmit(a.ctx, "vs:menu", action)
	}
}

// Opens an allowlisted link from the menu.
func (a *App) openLink(url string) func(*menu.CallbackData) {
	return func(*menu.CallbackData) { a.OpenExternal(url) }
}

// Builds the menu: File, Edit, View, Help (plus the app and Window menus on macOS).
func (a *App) menu() *menu.Menu {
	isMac := goruntime.GOOS == "darwin"
	m := menu.NewMenu()
	if isMac {
		m.Append(menu.AppMenu())
	}

	file := m.AddSubmenu("File")
	file.AddText("Export CSV", keys.CmdOrCtrl("e"), func(*menu.CallbackData) { a.send("export-csv") })
	file.AddText("Export PNG", nil, func(*menu.CallbackData) { a.send("export-png") })
	file.AddSeparator()
	file.AddText("Clear cache", nil, func(*menu.CallbackData) {
		_ = a.cache.Clear()
		a.send("cache-cleared")
	})
	if !isMac {
		file.AddSeparator()
		file.AddText("Quit", keys.CmdOrCtrl("q"), func(*menu.CallbackData) { wruntime.Quit(a.ctx) })
	}

	m.Append(menu.EditMenu())

	view := m.AddSubmenu("View")
	view.AddText("Focus Search", keys.CmdOrCtrl("k"), func(*menu.CallbackData) { a.send("focus-search") })
	view.AddText("Toggle Dark Mode", keys.CmdOrCtrl("d"), func(*menu.CallbackData) { a.send("toggle-theme") })
	view.AddSeparator()
	view.AddText("Reload", keys.CmdOrCtrl("r"), func(*menu.CallbackData) { wruntime.WindowReload(a.ctx) })
	view.AddText("Toggle Full Screen", nil, func(*menu.CallbackData) { toggleFullscreen(a.ctx) })

	if isMac {
		m.Append(menu.WindowMenu())
	}

	help := m.AddSubmenu("Help")
	help.AddText("About VariantScope", nil, func(*menu.CallbackData) {
		_, _ = wruntime.MessageDialog(a.ctx, wruntime.MessageDialogOptions{
			Type: wruntime.InfoDialog, Title: "About VariantScope",
			Message: "VariantScope " + a.version + "\n\n" + aboutText,
		})
	})
	help.AddText("GitHub Repository", nil, a.openLink(repoURL))
	help.AddText("Report an Issue", nil, a.openLink(repoURL+"/issues"))
	sources := help.AddSubmenu("Data Sources")
	sources.AddText("UniProt", nil, a.openLink("https://www.uniprot.org/"))
	sources.AddText("AlphaFold DB", nil, a.openLink("https://alphafold.ebi.ac.uk/"))
	sources.AddText("ClinVar", nil, a.openLink("https://www.ncbi.nlm.nih.gov/clinvar/"))
	sources.AddText("gnomAD", nil, a.openLink("https://gnomad.broadinstitute.org/"))
	a.builtMenu = m // kept for the end-to-end test hooks (e2e.go)
	return m
}

// Switches the window in or out of full screen.
func toggleFullscreen(ctx context.Context) {
	if wruntime.WindowIsFullscreen(ctx) {
		wruntime.WindowUnfullscreen(ctx)
	} else {
		wruntime.WindowFullscreen(ctx)
	}
}
