package main

// Small saved data of the page (the saved-genes list, folders, recent searches, theme), kept in
// <data folder>/preferences.json. In a browser this lives in localStorage; the Electron app kept
// it in Chromium's storage and copies it to this same file when it closes, so the Go app picks
// up your list and folders when you switch. Before the app's code runs, the page loads
// /vs-preferences.js (made here from the file); changes come back through SetPreference and
// RemovePreference.

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sync"
)

const (
	maxPreferenceBytes = 1 << 20 // one item (the folder layout is the largest, a few KB)
	maxPreferencesSize = 5 << 20 // all items together, like a browser's localStorage limit
)

// Allowed names: the page's own "vs:" items, but never saved API responses ("vs:http:...").
var preferenceKey = regexp.MustCompile(`^vs:[A-Za-z][A-Za-z0-9_-]{0,63}$`)

// Preferences holds the items in memory and writes the file after every change.
type Preferences struct {
	mu    sync.Mutex
	file  string
	items map[string]string
}

// Loads the preferences file (a missing or broken file counts as empty).
func LoadPreferences(dataDir string) *Preferences {
	p := &Preferences{file: filepath.Join(dataDir, "preferences.json"), items: map[string]string{}}
	raw, err := os.ReadFile(p.file)
	if err != nil {
		return p
	}
	var stored map[string]string
	if json.Unmarshal(raw, &stored) != nil {
		return p
	}
	total := 0
	for k, v := range stored {
		if preferenceKey.MatchString(k) && len(v) <= maxPreferenceBytes && total+len(v) <= maxPreferencesSize {
			p.items[k] = v
			total += len(v)
		}
	}
	return p
}

// Returns the script that hands the items to the page: window.__vsPreferences = {...};
func (p *Preferences) Script() []byte {
	p.mu.Lock()
	defer p.mu.Unlock()
	data, _ := json.Marshal(p.items) // JSON is valid JavaScript; strings are escaped
	return []byte(fmt.Sprintf("window.__vsPreferences = %s;\n", data))
}

// Stores one item; false if the name is not allowed or it would be too large.
func (p *Preferences) Set(key, value string) bool {
	if !preferenceKey.MatchString(key) || len(value) > maxPreferenceBytes {
		return false
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	total := len(value)
	for k, v := range p.items {
		if k != key {
			total += len(v)
		}
	}
	if total > maxPreferencesSize {
		return false
	}
	p.items[key] = value
	return p.save() == nil
}

// Removes one item (true if the file was updated).
func (p *Preferences) Remove(key string) bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	if _, ok := p.items[key]; !ok {
		return true
	}
	delete(p.items, key)
	return p.save() == nil
}

// Writes the file atomically (temporary file, then rename). Caller holds the lock.
func (p *Preferences) save() error {
	if err := os.MkdirAll(filepath.Dir(p.file), 0o755); err != nil {
		return err
	}
	data, err := json.Marshal(p.items)
	if err != nil {
		return err
	}
	tmp := fmt.Sprintf("%s.%d.tmp", p.file, os.Getpid())
	if err := os.WriteFile(tmp, data, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, p.file); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}
