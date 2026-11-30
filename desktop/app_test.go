package main

import (
	"encoding/json"
	"testing"
)

// DeleteCache refuses empty, oversized or unsafe gene lists, and deletes valid ones.
func TestDeleteCacheValidation(t *testing.T) {
	a := NewApp(t.TempDir(), "test")
	_ = a.cache.Set("k", "TP53", 200, json.RawMessage(`1`))
	tooMany := make([]string, 101)
	for i := range tooMany {
		tooMany[i] = "TP53"
	}
	for _, bad := range [][]string{nil, {}, {"../x"}, {"tp53"}, tooMany} {
		if n := a.DeleteCache(false, bad); n != 0 {
			t.Fatalf("DeleteCache(%v) removed %d files", bad, n)
		}
	}
	if n := a.DeleteCache(false, []string{"TP53"}); n != 1 {
		t.Fatalf("valid delete removed %d, want 1", n)
	}
}

// GetAppInfo uses the Electron platform names the page already knows.
func TestGetAppInfo(t *testing.T) {
	info := NewApp(t.TempDir(), "1.2.3").GetAppInfo()
	if info.Name != "VariantScope" || info.Version != "1.2.3" || info.Platform == "windows" {
		t.Fatalf("unexpected %+v", info)
	}
}
