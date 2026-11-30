package main

// Which addresses the app may fetch from, and which links it may open in the system browser.
// Same lists and rules as config/allowlist.js (which the website's security policy uses).

import (
	"net/url"
	"slices"
	"strings"
)

// Public data APIs the app may fetch from (https only, standard port).
var apiHosts = []string{
	"rest.uniprot.org",
	"alphafold.ebi.ac.uk",
	"eutils.ncbi.nlm.nih.gov",
	"gnomad.broadinstitute.org",
}

// Websites that may be opened in the system browser (never inside the app).
var linkHosts = append(slices.Clone(apiHosts),
	"www.uniprot.org",
	"www.ncbi.nlm.nih.gov",
	"github.com",
)

// Parses an address and returns it only if it is plain https with no user name, password or
// unusual port; otherwise nil.
func parseHTTPS(raw string) *url.URL {
	if len(raw) == 0 || len(raw) > 4096 {
		return nil
	}
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host == "" || u.Opaque != "" {
		return nil
	}
	if u.User != nil {
		return nil
	}
	if port := u.Port(); port != "" && port != "443" {
		return nil
	}
	return u
}

// Decides if the app may fetch this address; returns the parsed address or a reason it is blocked.
func checkAPIURL(raw string) (*url.URL, string) {
	u := parseHTTPS(raw)
	if u == nil {
		return nil, "Blocked: only plain https URLs are allowed."
	}
	if host := strings.ToLower(u.Hostname()); !slices.Contains(apiHosts, host) {
		return nil, `Blocked: host "` + host + `" is not on the allowlist.`
	}
	return u, ""
}

// Decides if a link may be opened in the system browser (https and an allowlisted host).
func isAllowedExternalLink(raw string) bool {
	u := parseHTTPS(raw)
	return u != nil && slices.Contains(linkHosts, strings.ToLower(u.Hostname()))
}

// Writes an allowlisted address the way a browser's URL parser does (WHATWG "href"): lowercase
// scheme and host, no default port, "/" for an empty path, and the same characters
// percent-encoded in the query. The Electron app used that text in its saved-file keys, so the
// Go app must produce exactly the same text to find genes saved by the Electron version.
func browserHref(u *url.URL) string {
	var b strings.Builder
	b.WriteString(strings.ToLower(u.Scheme))
	b.WriteString("://")
	b.WriteString(strings.ToLower(u.Hostname()))
	if port := u.Port(); port != "" && port != "443" {
		b.WriteString(":" + port)
	}
	path := u.EscapedPath()
	if path == "" {
		path = "/"
	}
	b.WriteString(path)
	if u.RawQuery != "" || u.ForceQuery {
		b.WriteString("?")
		b.WriteString(encodeQueryLikeBrowser(u.RawQuery))
	}
	if u.Fragment != "" {
		b.WriteString("#" + u.EscapedFragment())
	}
	return b.String()
}

// Percent-encodes the bytes a browser encodes in an https query: controls, space, non-ASCII and
// the characters " # < > ' (everything else, including existing %xx, is kept as written).
func encodeQueryLikeBrowser(query string) string {
	const hex = "0123456789ABCDEF"
	var b strings.Builder
	for i := 0; i < len(query); i++ {
		c := query[i]
		if c <= 0x20 || c >= 0x7F || strings.IndexByte(`"#<>'`, c) >= 0 {
			b.WriteByte('%')
			b.WriteByte(hex[c>>4])
			b.WriteByte(hex[c&15])
			continue
		}
		b.WriteByte(c)
	}
	return b.String()
}
