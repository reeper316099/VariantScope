package main

import (
	"strings"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/menu"
)

// Collects the labels of a menu, depth first.
func labels(m *menu.Menu) []string {
	var out []string
	for _, item := range m.Items {
		if item.Label != "" {
			out = append(out, item.Label)
		}
		if item.SubMenu != nil {
			out = append(out, labels(item.SubMenu)...)
		}
	}
	return out
}

// The menu has the same items as the Electron app's, and every Help link is on the allowlist.
func TestMenuItems(t *testing.T) {
	got := strings.Join(labels(NewApp(t.TempDir(), "test").menu()), "|")
	for _, want := range []string{"Export CSV", "Export PNG", "Clear cache", "Focus Search", "Toggle Dark Mode",
		"About VariantScope", "GitHub Repository", "Report an Issue", "UniProt", "AlphaFold DB", "ClinVar", "gnomAD"} {
		if !strings.Contains(got, want) {
			t.Errorf("menu is missing %q (has %s)", want, got)
		}
	}
	for _, url := range []string{repoURL, repoURL + "/issues", "https://www.uniprot.org/", "https://alphafold.ebi.ac.uk/",
		"https://www.ncbi.nlm.nih.gov/clinvar/", "https://gnomad.broadinstitute.org/"} {
		if !isAllowedExternalLink(url) {
			t.Errorf("menu link %s is not on the allowlist", url)
		}
	}
}
