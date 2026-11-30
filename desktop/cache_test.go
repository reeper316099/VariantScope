package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// A saved entry comes back with its status and data, and is not out of date.
func TestCacheSetGet(t *testing.T) {
	c := NewDiskCache(t.TempDir())
	if err := c.Set("GET\nhttps://x/1\n", "TP53", 200, json.RawMessage(`{"a":1}`)); err != nil {
		t.Fatal(err)
	}
	entry, stale, ok := c.Get("GET\nhttps://x/1\n", "TP53")
	if !ok || stale || entry.Status != 200 || string(entry.Data) != `{"a":1}` {
		t.Fatalf("got ok=%v stale=%v entry=%+v", ok, stale, entry)
	}
	if _, _, ok := c.Get("GET\nhttps://x/2\n", "TP53"); ok {
		t.Fatal("a missing key was found")
	}
}

// File names are "<gene>~<sha256>.json", and bad gene tags fall back to "_" (never used in paths).
func TestCacheFileNames(t *testing.T) {
	dir := t.TempDir()
	c := NewDiskCache(dir)
	_ = c.Set("k", "BRCA1", 200, json.RawMessage(`1`))
	_ = c.Set("k", "../etc", 200, json.RawMessage(`1`))
	names, _ := os.ReadDir(dir)
	var got []string
	for _, n := range names {
		got = append(got, n.Name())
	}
	// sha256("k")
	const h = "8254c329a92850f6d539dd376f4816ee2764517da5e0235514af433164480d7a"
	want := []string{"BRCA1~" + h + ".json", "_~" + h + ".json"}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("got %v, want %v", got, want)
	}
}

// Files written by the Electron app (same format) are read, and old ones are marked stale.
func TestCacheReadsElectronFilesAndStaleness(t *testing.T) {
	dir := t.TempDir()
	c := NewDiskCache(dir)
	old := time.Now().Add(-8 * 24 * time.Hour).UnixMilli()
	raw := `{"fetchedAt":` + jsonInt(old) + `,"status":200,"data":{"gene":"TP53"}}`
	if err := os.WriteFile(c.fileFor("key", "TP53"), []byte(raw), 0o644); err != nil {
		t.Fatal(err)
	}
	entry, stale, ok := c.Get("key", "TP53")
	if !ok || !stale || string(entry.Data) != `{"gene":"TP53"}` {
		t.Fatalf("got ok=%v stale=%v data=%s", ok, stale, entry.Data)
	}
}

// Broken files are treated as missing instead of failing.
func TestCacheIgnoresBrokenFiles(t *testing.T) {
	c := NewDiskCache(t.TempDir())
	_ = os.MkdirAll(c.dir, 0o755)
	_ = os.WriteFile(c.fileFor("key", "TP53"), []byte("{not json"), 0o644)
	if _, _, ok := c.Get("key", "TP53"); ok {
		t.Fatal("a broken file was accepted")
	}
}

// Listing groups sizes per gene, deleting removes only the chosen genes, and all clears everything.
func TestCacheListAndDelete(t *testing.T) {
	dir := t.TempDir()
	c := NewDiskCache(dir)
	for _, k := range []string{"a", "b"} {
		_ = c.Set(k, "TP53", 200, json.RawMessage(`[1,2,3]`))
	}
	_ = c.Set("c", "BRCA1", 200, json.RawMessage(`[1]`))
	_ = os.WriteFile(filepath.Join(dir, "notes.txt"), []byte("not a cache file"), 0o644)

	sizes := map[string]GroupSize{}
	for _, g := range c.ListGroups() {
		sizes[g.Group] = g
	}
	if sizes["TP53"].Entries != 2 || sizes["BRCA1"].Entries != 1 || len(sizes) != 2 {
		t.Fatalf("unexpected listing %+v", sizes)
	}
	if sizes["TP53"].Bytes <= 0 {
		t.Fatal("sizes should be counted")
	}
	if n, err := c.DeleteGroups(false, []string{"TP53"}); err != nil || n != 2 {
		t.Fatalf("deleted %d (%v), want 2", n, err)
	}
	if n, _ := c.DeleteGroups(true, nil); n != 1 {
		t.Fatalf("delete all removed %d, want 1", n)
	}
	if _, err := os.Stat(dir); !os.IsNotExist(err) {
		t.Fatal("delete all should remove the folder")
	}
	if got := c.ListGroups(); len(got) != 0 {
		t.Fatalf("listing after delete = %+v", got)
	}
}

// Formats an int64 for JSON text in tests.
func jsonInt(n int64) string {
	b, _ := json.Marshal(n)
	return string(b)
}
