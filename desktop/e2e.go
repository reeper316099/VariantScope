package main

// Test hooks for the desktop end-to-end tests (tests/e2e/desktop.spec.js, run on Windows CI with
// Playwright connected to WebView2). Every hook is off unless VARIANTSCOPE_E2E=1 is set, so the
// released app behaves normally:
//   - E2EMenu / E2EClickMenu: read and click the real application menu (Playwright cannot reach
//     a native menu).
//   - VARIANTSCOPE_E2E_SAVE_DIR: SaveFile writes there instead of showing the Save dialog
//     ("cancel" acts like pressing Cancel).
//   - VARIANTSCOPE_E2E_OPENED_LOG: OpenExternal writes the address to that file instead of
//     opening the browser.
// The Windows web view's debugging port (VARIANTSCOPE_E2E_CDP_PORT) is opened by the Wails patch.

import (
	"os"
	"strings"

	"github.com/wailsapp/wails/v2/pkg/menu"
)

// Reports whether the end-to-end test hooks are on.
func e2eEnabled() bool { return os.Getenv("VARIANTSCOPE_E2E") == "1" }

// MenuEntry is one menu item as the tests see it.
type MenuEntry struct {
	Label       string `json:"label"`
	Accelerator string `json:"accelerator"`
}

// Lists every item of a menu, depth first.
func flatMenu(m *menu.Menu) []*menu.MenuItem {
	if m == nil {
		return nil
	}
	var out []*menu.MenuItem
	for _, item := range m.Items {
		out = append(out, item)
		out = append(out, flatMenu(item.SubMenu)...)
	}
	return out
}

// Writes a shortcut the way the Electron tests expected it, for example "CmdOrCtrl+E".
func acceleratorText(item *menu.MenuItem) string {
	if item.Accelerator == nil {
		return ""
	}
	parts := []string{}
	for _, m := range item.Accelerator.Modifiers {
		if m == "cmdorctrl" {
			parts = append(parts, "CmdOrCtrl")
		} else {
			parts = append(parts, string(m))
		}
	}
	return strings.Join(append(parts, strings.ToUpper(item.Accelerator.Key)), "+")
}

// E2EMenu returns the menu's labels and shortcuts (nothing outside end-to-end tests).
func (a *App) E2EMenu() []MenuEntry {
	if !e2eEnabled() {
		return nil
	}
	var out []MenuEntry
	for _, item := range flatMenu(a.builtMenu) {
		if item.Label != "" {
			out = append(out, MenuEntry{Label: item.Label, Accelerator: acceleratorText(item)})
		}
	}
	return out
}

// E2EClickMenu clicks the menu item with this label (false outside end-to-end tests or if absent).
func (a *App) E2EClickMenu(label string) bool {
	if !e2eEnabled() {
		return false
	}
	for _, item := range flatMenu(a.builtMenu) {
		if item.Label == label && item.Click != nil {
			item.Click(&menu.CallbackData{MenuItem: item})
			return true
		}
	}
	return false
}
