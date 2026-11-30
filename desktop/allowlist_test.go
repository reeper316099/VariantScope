package main

import "testing"

// Only plain https addresses on the API list may be fetched.
func TestCheckAPIURL(t *testing.T) {
	allowed := []string{
		"https://rest.uniprot.org/uniprotkb/search?query=x",
		"https://alphafold.ebi.ac.uk/api/prediction/P04637",
		"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
		"https://gnomad.broadinstitute.org/api",
		"https://REST.UNIPROT.ORG/x",
		"https://rest.uniprot.org:443/x",
	}
	for _, raw := range allowed {
		if u, msg := checkAPIURL(raw); u == nil {
			t.Errorf("%s was blocked: %s", raw, msg)
		}
	}
	blocked := []string{
		"", "http://rest.uniprot.org/x", "https://www.uniprot.org/x", "https://example.org",
		"https://a:b@rest.uniprot.org/x", "https://rest.uniprot.org:8080/x", "javascript:alert(1)",
		"https://rest.uniprot.org.evil.com/x", "//rest.uniprot.org/x",
		"https://rest.uniprot.org/" + string(make([]byte, 4100)),
	}
	for _, raw := range blocked {
		if u, _ := checkAPIURL(raw); u != nil {
			t.Errorf("%q was allowed", raw)
		}
	}
}

// Links may open in the browser only for the API hosts plus the three websites.
func TestIsAllowedExternalLink(t *testing.T) {
	for _, raw := range []string{"https://www.uniprot.org/uniprotkb/P04637/entry", "https://github.com/reeper316099/VariantScope", "https://www.ncbi.nlm.nih.gov/clinvar/"} {
		if !isAllowedExternalLink(raw) {
			t.Errorf("%s should be allowed", raw)
		}
	}
	for _, raw := range []string{"http://github.com", "https://example.org", "https://github.com.evil.io/x", "mailto:a@b.c"} {
		if isAllowedExternalLink(raw) {
			t.Errorf("%s should be blocked", raw)
		}
	}
}

// browserHref must give the same text as a browser's new URL(x).href (the expected values were
// produced with Node.js), because the Electron app used that text in its saved-file keys.
func TestBrowserHrefMatchesBrowser(t *testing.T) {
	for _, c := range browserHrefCases {
		u, msg := checkAPIURL(c.in)
		if u == nil {
			t.Fatalf("%s blocked: %s", c.in, msg)
		}
		if got := browserHref(u); got != c.want {
			t.Errorf("browserHref(%q)\n got  %q\n want %q", c.in, got, c.want)
		}
	}
}

// Inputs built the way the app builds them (URLSearchParams), plus edge cases, with the href a
// browser gives (node -e 'console.log(new URL(x).href)').
var browserHrefCases = []struct{ in, want string }{
	{"https://rest.uniprot.org/uniprotkb/search?query=gene_exact%3ATP53+AND+organism_id%3A9606+AND+reviewed%3Atrue&fields=accession%2Cgene_names%2Cprotein_name%2Clength%2Csequence&format=json&size=5", "https://rest.uniprot.org/uniprotkb/search?query=gene_exact%3ATP53+AND+organism_id%3A9606+AND+reviewed%3Atrue&fields=accession%2Cgene_names%2Cprotein_name%2Clength%2Csequence&format=json&size=5"},
	{"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=clinvar&term=TP53%5Bgene%5D+AND+%22missense+variant%22%5Bmolecular+consequence%5D&retmode=json&retstart=0&retmax=500", "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=clinvar&term=TP53%5Bgene%5D+AND+%22missense+variant%22%5Bmolecular+consequence%5D&retmode=json&retstart=0&retmax=500"},
	{"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=clinvar&retmode=json&id=12345%2C67890", "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=clinvar&retmode=json&id=12345%2C67890"},
	{"https://alphafold.ebi.ac.uk/api/prediction/P04637", "https://alphafold.ebi.ac.uk/api/prediction/P04637"},
	{"https://gnomad.broadinstitute.org/api", "https://gnomad.broadinstitute.org/api"},
	{"https://REST.UNIPROT.ORG:443/x?a=b c&q=\"it's\"<>", "https://rest.uniprot.org/x?a=b%20c&q=%22it%27s%22%3C%3E"},
	{"https://rest.uniprot.org", "https://rest.uniprot.org/"},
	{"https://rest.uniprot.org/x?é=ü", "https://rest.uniprot.org/x?%C3%A9=%C3%BC"},
}
