package main

// Saved API responses: one JSON file per request in <data folder>/api-cache. The format and file
// names are the same as the Electron app's (VariantScope up to 0.6.0), so genes saved by the
// Electron version open in the Go version too.

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Data older than this is marked "out of date" but never deleted for its age (same rule as
// src/core/freshness.js).
const outOfDate = 7 * 24 * time.Hour

// The tag for files that belong to no gene.
const untagged = "_"

var groupPattern = regexp.MustCompile(`^[A-Z0-9-]{1,20}$`)

// Reports whether a gene tag is safe to use in a file name.
func isValidGroup(group string) bool { return groupPattern.MatchString(group) }

// DiskCache stores responses as files in one folder; nothing touches the disk until it is used.
type DiskCache struct{ dir string }

// CacheEntry is one saved response as stored on disk.
type CacheEntry struct {
	FetchedAt int64           `json:"fetchedAt"` // Unix time in milliseconds
	Status    int             `json:"status"`
	Data      json.RawMessage `json:"data"`
}

// GroupSize is how much is saved for one gene tag (for the home page).
type GroupSize struct {
	Group   string `json:"group"`
	Bytes   int64  `json:"bytes"`
	Entries int    `json:"entries"`
}

// Creates a cache rooted at dir.
func NewDiskCache(dir string) *DiskCache { return &DiskCache{dir: dir} }

// Turns a request description into its file path: "<gene tag>~<sha256 of key>.json".
func (c *DiskCache) fileFor(key, group string) string {
	sum := sha256.Sum256([]byte(key))
	if !isValidGroup(group) {
		group = untagged
	}
	return filepath.Join(c.dir, group+"~"+hex.EncodeToString(sum[:])+".json")
}

// Reads the gene tag from a file name (older files without a tag count as untagged).
func tagOf(name string) string {
	if i := strings.IndexByte(name, '~'); i >= 0 {
		return name[:i]
	}
	return untagged
}

// Lists the cache file names (none if the folder does not exist yet).
func (c *DiskCache) files() []string {
	entries, err := os.ReadDir(c.dir)
	if err != nil {
		return nil
	}
	var names []string
	for _, e := range entries {
		if !e.IsDir() && strings.HasSuffix(e.Name(), ".json") {
			names = append(names, e.Name())
		}
	}
	return names
}

// Reads an entry of any age; ok is false if it is missing or unreadable. stale says it is older
// than the out-of-date limit.
func (c *DiskCache) Get(key, group string) (entry CacheEntry, stale bool, ok bool) {
	raw, err := os.ReadFile(c.fileFor(key, group))
	if err != nil || json.Unmarshal(raw, &entry) != nil || entry.Data == nil {
		return CacheEntry{}, false, false
	}
	age := time.Since(time.UnixMilli(entry.FetchedAt))
	return entry, age > outOfDate, true
}

// Writes an entry atomically (temporary file, then rename) so a crash can't leave half a file.
func (c *DiskCache) Set(key, group string, status int, data json.RawMessage) error {
	if err := os.MkdirAll(c.dir, 0o755); err != nil {
		return err
	}
	raw, err := json.Marshal(CacheEntry{FetchedAt: time.Now().UnixMilli(), Status: status, Data: data})
	if err != nil {
		return err
	}
	file := c.fileFor(key, group)
	tmp := fmt.Sprintf("%s.%d.tmp", file, os.Getpid())
	if err := os.WriteFile(tmp, raw, 0o644); err != nil {
		return err
	}
	if err := os.Rename(tmp, file); err != nil {
		_ = os.Remove(tmp)
		return err
	}
	return nil
}

// Sizes per gene tag, in no particular order.
func (c *DiskCache) ListGroups() []GroupSize {
	totals := map[string]*GroupSize{}
	order := []string{}
	for _, name := range c.files() {
		info, err := os.Stat(filepath.Join(c.dir, name))
		if err != nil {
			continue // the file disappeared while listing
		}
		group := tagOf(name)
		if totals[group] == nil {
			totals[group] = &GroupSize{Group: group}
			order = append(order, group)
		}
		totals[group].Bytes += info.Size()
		totals[group].Entries++
	}
	out := make([]GroupSize, 0, len(order))
	for _, g := range order {
		out = append(out, *totals[g])
	}
	return out
}

// Deletes the files of the given gene tags (or everything when all is true); returns how many
// files were removed.
func (c *DiskCache) DeleteGroups(all bool, groups []string) (int, error) {
	names := c.files()
	if all {
		return len(names), c.Clear()
	}
	wanted := map[string]bool{}
	for _, g := range groups {
		wanted[g] = true
	}
	removed := 0
	for _, name := range names {
		if !wanted[tagOf(name)] {
			continue
		}
		if err := os.Remove(filepath.Join(c.dir, name)); err != nil && !errors.Is(err, os.ErrNotExist) {
			return removed, err
		}
		removed++
	}
	return removed, nil
}

// Deletes every saved response (File > Clear cache).
func (c *DiskCache) Clear() error { return os.RemoveAll(c.dir) }
