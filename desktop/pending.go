package main

// Temporary (phase 1 of the Go port): the page's network, save and link functions are ported in
// phases 2 and 3. Until then they answer with a clear error instead of pretending to work.
// This build is not shipped; the Electron app is still the released desktop app.

import "encoding/json"

// FetchOptions are the request settings the page may pass to FetchJSON.
type FetchOptions struct {
	Method       string `json:"method"`
	Body         string `json:"body"`
	ResponseType string `json:"responseType"`
	NoCache      bool   `json:"noCache"`
	Group        string `json:"group"`
}

// FetchResult is the answer the page gets, in the same shape the Electron app returned.
type FetchResult struct {
	OK        bool            `json:"ok"`
	Status    int             `json:"status,omitempty"`
	Data      json.RawMessage `json:"data,omitempty"`
	Cached    bool            `json:"cached"`
	Stale     bool            `json:"stale,omitempty"`
	FetchedAt int64           `json:"fetchedAt,omitempty"`
	Offline   bool            `json:"offline,omitempty"`
	Error     string          `json:"error,omitempty"`
}

// SimpleResult answers SaveFile and OpenExternal.
type SimpleResult struct {
	OK       bool   `json:"ok"`
	Canceled bool   `json:"canceled,omitempty"`
	Name     string `json:"name,omitempty"`
	Error    string `json:"error,omitempty"`
}

const notPorted = "Not available yet in the Go version of the desktop app."

// FetchJSON is not ported yet (phase 2).
func (a *App) FetchJSON(url string, opts FetchOptions) FetchResult {
	return FetchResult{OK: false, Error: notPorted}
}

// SaveFile is not ported yet (phase 3).
func (a *App) SaveFile(kind, suggestedName, data string, isBase64 bool) SimpleResult {
	return SimpleResult{OK: false, Error: notPorted}
}

// OpenExternal is not ported yet (phase 3).
func (a *App) OpenExternal(url string) SimpleResult {
	return SimpleResult{OK: false, Error: notPorted}
}
