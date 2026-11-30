package main

import (
	"html"
	"os"
	"regexp"
	"testing"
)

// The CSP header Go sends must be exactly the <meta> CSP the Vite build put in index.html
// (buildCsp('electron') in electron/csp.js), so the two layers can never disagree.
func TestCSPMatchesBuiltPage(t *testing.T) {
	page, err := os.ReadFile("frontend/dist/index.html")
	if err != nil {
		t.Skip("frontend/dist is not built (run npm run build:desktop first)")
	}
	m := regexp.MustCompile(`http-equiv="Content-Security-Policy" content="([^"]+)"`).FindSubmatch(page)
	if m == nil {
		t.Fatal("index.html has no Content-Security-Policy meta tag")
	}
	if got := html.UnescapeString(string(m[1])); got != contentSecurityPolicy {
		t.Fatalf("CSP mismatch:\n meta: %s\n Go:   %s", got, contentSecurityPolicy)
	}
}
