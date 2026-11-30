package main

import (
	"encoding/base64"
	"strings"
	"testing"
)

// Suggested names become safe file names with the right extension.
func TestSafeFileName(t *testing.T) {
	cases := map[string]string{
		"TP53_variants.csv":   "TP53_variants.csv",
		"TP53 variants":       "TP53_variants.csv",
		"../../etc/passwd":    "passwd.csv",
		"..":                  "variantscope.csv",
		"":                    "variantscope.csv",
		"BRCA1_structure.PNG": "BRCA1_structure.PNG",
	}
	for in, want := range cases {
		kind := "csv"
		if strings.HasSuffix(strings.ToLower(want), ".png") {
			kind = "png"
		}
		if got := safeFileName(in, kind); got != want {
			t.Errorf("safeFileName(%q) = %q, want %q", in, got, want)
		}
	}
}

// Text is saved as it is, PNG data is decoded, and bad or oversized data is refused.
func TestFileBytes(t *testing.T) {
	if b, p := fileBytes("a,b\n1,2\n", false); p != "" || string(b) != "a,b\n1,2\n" {
		t.Fatalf("text: %q %q", b, p)
	}
	png := []byte{0x89, 'P', 'N', 'G'}
	if b, p := fileBytes(base64.StdEncoding.EncodeToString(png), true); p != "" || string(b) != string(png) {
		t.Fatalf("png: %v %q", b, p)
	}
	if _, p := fileBytes("not base64!!", true); p != "Bad data." {
		t.Fatalf("bad base64: %q", p)
	}
	if _, p := fileBytes(strings.Repeat("a", maxSaveBytes+1), false); p != "File too large." {
		t.Fatalf("too large: %q", p)
	}
}

// Unsupported kinds are refused before any dialog; links outside the allowlist are refused.
func TestSaveAndOpenRefusals(t *testing.T) {
	a := NewApp(t.TempDir(), "test")
	if r := a.SaveFile("exe", "x", "y", false); r.OK || r.Error != "Unsupported file type." {
		t.Fatalf("SaveFile exe: %+v", r)
	}
	for _, url := range []string{"https://example.org", "http://github.com", "file:///etc/passwd"} {
		if r := a.OpenExternal(url); r.OK {
			t.Fatalf("OpenExternal(%q) was allowed", url)
		}
	}
}
