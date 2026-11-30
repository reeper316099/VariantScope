package main

// Temporary (Go port, until phase 3): saving files and opening links are not ported yet. Until
// then they answer with a clear error instead of pretending to work. This build is not shipped;
// the Electron app is still the released desktop app.

// SimpleResult answers SaveFile and OpenExternal.
type SimpleResult struct {
	OK       bool   `json:"ok"`
	Canceled bool   `json:"canceled,omitempty"`
	Name     string `json:"name,omitempty"`
	Error    string `json:"error,omitempty"`
}

const notPorted = "Not available yet in the Go version of the desktop app."

// SaveFile is not ported yet (phase 3).
func (a *App) SaveFile(kind, suggestedName, data string, isBase64 bool) SimpleResult {
	return SimpleResult{OK: false, Error: notPorted}
}

// OpenExternal is not ported yet (phase 3).
func (a *App) OpenExternal(url string) SimpleResult {
	return SimpleResult{OK: false, Error: notPorted}
}
