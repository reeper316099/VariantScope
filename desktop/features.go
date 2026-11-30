package main

// Saving files and opening links for the page (the Electron app did these in its main process).

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	wruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

const maxSaveBytes = 50 * 1024 * 1024

// SimpleResult answers SaveFile and OpenExternal, in the shape the Electron app returned.
type SimpleResult struct {
	OK       bool   `json:"ok"`
	Canceled bool   `json:"canceled,omitempty"`
	Name     string `json:"name,omitempty"`
	Error    string `json:"error,omitempty"`
}

var unsafeNameChars = regexp.MustCompile(`[^A-Za-z0-9_.-]+`)

// Turns the page's suggested name into a safe file name with the right extension
// ("../TP53 variants" -> "TP53_variants.csv"), like the Electron app.
func safeFileName(suggested, kind string) string {
	name := unsafeNameChars.ReplaceAllString(filepath.Base(filepath.Clean("/"+suggested)), "_")
	if name == "" || name == "." || name == "_" {
		name = "variantscope"
	}
	if !strings.HasSuffix(strings.ToLower(name), "."+kind) {
		name += "." + kind
	}
	return name
}

// Turns the page's data into the bytes to write: text as it is, PNG from base64.
func fileBytes(data string, isBase64 bool) ([]byte, string) {
	if !isBase64 {
		if len(data) > maxSaveBytes {
			return nil, "File too large."
		}
		return []byte(data), ""
	}
	if base64.StdEncoding.DecodedLen(len(data)) > maxSaveBytes {
		return nil, "File too large."
	}
	raw, err := base64.StdEncoding.DecodeString(data)
	if err != nil {
		return nil, "Bad data."
	}
	return raw, ""
}

// SaveFile asks where to save with the system's Save dialog, then writes the file. kind is "csv"
// (text) or "png" (base64 bytes from the page).
func (a *App) SaveFile(kind, suggestedName, data string, isBase64 bool) SimpleResult {
	if kind != "csv" && kind != "png" {
		return SimpleResult{Error: "Unsupported file type."}
	}
	content, problem := fileBytes(data, isBase64)
	if problem != "" {
		return SimpleResult{Error: problem}
	}
	// End-to-end tests only (e2e.go): no Save dialog; write into the folder the test chose.
	if dir := os.Getenv("VARIANTSCOPE_E2E_SAVE_DIR"); e2eEnabled() && dir != "" {
		if dir == "cancel" {
			return SimpleResult{Canceled: true}
		}
		target := filepath.Join(dir, safeFileName(suggestedName, kind))
		if err := os.WriteFile(target, content, 0o644); err != nil {
			return SimpleResult{Error: "The file could not be written."}
		}
		return SimpleResult{OK: true, Name: filepath.Base(target)}
	}
	if a.ctx == nil {
		return SimpleResult{Error: "The window is not ready."}
	}
	target, err := wruntime.SaveFileDialog(a.ctx, wruntime.SaveDialogOptions{
		DefaultFilename: safeFileName(suggestedName, kind),
		Filters:         []wruntime.FileFilter{{DisplayName: strings.ToUpper(kind), Pattern: "*." + kind}},
	})
	if err != nil {
		return SimpleResult{Error: "The Save dialog could not be opened."}
	}
	if target == "" {
		return SimpleResult{Canceled: true}
	}
	if err := os.WriteFile(target, content, 0o644); err != nil {
		return SimpleResult{Error: "The file could not be written."}
	}
	return SimpleResult{OK: true, Name: filepath.Base(target)}
}

// OpenExternal opens an allowlisted https link in the system browser (never in the app window).
func (a *App) OpenExternal(url string) SimpleResult {
	if !isAllowedExternalLink(url) {
		return SimpleResult{OK: false}
	}
	// End-to-end tests only (e2e.go): record the address instead of opening the browser.
	if log := os.Getenv("VARIANTSCOPE_E2E_OPENED_LOG"); e2eEnabled() && log != "" {
		f, err := os.OpenFile(log, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o644)
		if err != nil {
			return SimpleResult{OK: false}
		}
		_, _ = f.WriteString(url + "\n")
		_ = f.Close()
		return SimpleResult{OK: true}
	}
	if a.ctx == nil {
		return SimpleResult{OK: false}
	}
	wruntime.BrowserOpenURL(a.ctx, url)
	return SimpleResult{OK: true}
}
