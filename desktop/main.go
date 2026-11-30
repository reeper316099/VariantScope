// VariantScope desktop app in Go: opens the shared web UI in the system webview (Wails) and gives
// it the same six desktop functions the Electron app had (see bridge/wails-bridge.js).
package main

import (
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

// The built UI (npm run build:desktop writes it here before the Go build).
//
//go:embed all:frontend/dist
var assets embed.FS

// Set at build time with -ldflags "-X main.version=1.2.3"; "dev" means a local development build.
var version = "dev"

// Starts the app: works out the data folder, then opens the window with the hardened options.
func main() {
	dataDir, err := userDataDir()
	if err != nil {
		log.Fatalf("cannot find a folder for saved data: %v", err)
	}
	app := NewApp(dataDir, version)
	window := loadWindowState(dataDir)
	startState := options.Normal
	if window.Maximized {
		startState = options.Maximised
	}
	err = wails.Run(&options.App{
		Title:            "VariantScope",
		Width:            window.Width,
		Height:           window.Height,
		WindowStartState: startState,
		OnBeforeClose:    app.beforeClose,
		MinWidth:         1000,
		MinHeight:        700,
		// Background mode (tests only): the window stays hidden and, with the Wails patch, the
		// app never takes focus or shows a Dock icon.
		StartHidden: os.Getenv("VARIANTSCOPE_BACKGROUND") == "1",
		AssetServer: &assetserver.Options{Assets: assets, Middleware: pageMiddleware(app)},
		OnStartup:   app.startup,
		OnDomReady:  app.runSelfTest,
		Menu:        app.menu(),
		Bind:        []interface{}{app},
		// No "Inspect element" or other browser menu on right-click.
		EnableDefaultContextMenu: false,
		// One window per data folder, like Electron's single-instance lock. Tests use their own
		// throwaway folder, so they never clash with the app you have open.
		SingleInstanceLock: &options.SingleInstanceLock{
			UniqueId:               "com.reeper316099.variantscope." + shortHash(dataDir),
			OnSecondInstanceLaunch: app.onSecondInstance,
		},
		Mac: &mac.Options{
			About: &mac.AboutInfo{
				Title:   "VariantScope " + version,
				Message: aboutText,
			},
		},
		Windows: &windows.Options{
			// Keep the webview's own data next to ours (not in a folder named after the .exe).
			WebviewUserDataPath: filepath.Join(dataDir, "webview"),
		},
	})
	if err != nil {
		log.Fatalf("the window could not be opened: %v", err)
	}
}

// The About text, shared by the macOS About box and the Help menu.
const aboutText = "Explore where disease-linked protein variants cluster, using AlphaFold, ClinVar and gnomAD.\n\nEducational use only. Not medical advice."

// Returns the folder for saved data: VARIANTSCOPE_USER_DATA in tests, otherwise the same folder
// the Electron app used (for example ~/Library/Application Support/VariantScope on macOS).
func userDataDir() (string, error) {
	if dir := os.Getenv("VARIANTSCOPE_USER_DATA"); dir != "" {
		return dir, nil
	}
	base, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, "VariantScope"), nil
}

// Returns the first 12 hex characters of the SHA-256 of a string (a short, stable id).
func shortHash(text string) string {
	sum := sha256.Sum256([]byte(text))
	return hex.EncodeToString(sum[:])[:12]
}

// Adds the Content-Security-Policy (and no MIME sniffing) to every file the window loads, as a
// second layer next to the <meta> tag in index.html, and serves /vs-preferences.js (the page's
// saved items, made fresh from the preferences file).
func pageMiddleware(app *App) assetserver.Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Security-Policy", contentSecurityPolicy)
			w.Header().Set("X-Content-Type-Options", "nosniff")
			if r.URL.Path == "/vs-preferences.js" {
				w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
				w.Header().Set("Cache-Control", "no-store")
				_, _ = w.Write(app.prefs.Script())
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// The page's security policy: no network access at all (all data goes through Go), only our
// own scripts and styles. It must match buildCsp('electron') in electron/csp.js; csp_test.go
// checks this against the built index.html.
var contentSecurityPolicy = fmt.Sprint(
	"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; ",
	"font-src 'self'; connect-src 'none'; worker-src 'self' blob:; object-src 'none'; ",
	"base-uri 'none'; form-action 'none'",
)
