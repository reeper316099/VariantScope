package main

import (
	"bytes"
	"compress/gzip"
	"compress/zlib"
	"context"
	"crypto/tls"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

// A fake API server reached through the real allowlisted host names: every connection is sent
// to the local test server, so no request leaves this computer.
type fakeAPI struct {
	server *httptest.Server
	mu     sync.Mutex
	hits   []hit
}

// One request the fake server received.
type hit struct {
	at     time.Time
	method string
	path   string
	body   string
	header http.Header
}

// Starts a fake API that answers with handler and records every request.
func newFakeAPI(t *testing.T, handler http.HandlerFunc) *fakeAPI {
	t.Helper()
	f := &fakeAPI{}
	f.server = httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		f.mu.Lock()
		f.hits = append(f.hits, hit{time.Now(), r.Method, r.URL.RequestURI(), string(body), r.Header.Clone()})
		f.mu.Unlock()
		handler(w, r)
	}))
	t.Cleanup(f.server.Close)
	return f
}

// Number of requests received so far.
func (f *fakeAPI) count() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.hits)
}

// A transport that connects every host to the fake server (test certificate accepted).
func (f *fakeAPI) transport() http.RoundTripper {
	addr := f.server.Listener.Addr().String()
	return &http.Transport{
		DialContext: func(ctx context.Context, network, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, network, addr)
		},
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true}, // test server only
	}
}

// A fetcher wired to the fake API with a fresh, empty cache.
func (f *fakeAPI) fetcher(t *testing.T) *Fetcher {
	return NewFetcher(NewDiskCache(t.TempDir()), "VariantScope/test", f.transport())
}

// Answers every request with a small JSON object.
func okJSON(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.WriteString(w, `{"gene": "TP53"}`)
}

const uniprotURL = "https://rest.uniprot.org/uniprotkb/search?query=gene_exact:TP53"

// Addresses outside the allowlist are refused before any network request.
func TestFetchBlocksAddresses(t *testing.T) {
	api := newFakeAPI(t, okJSON)
	f := api.fetcher(t)
	for _, raw := range []string{
		"http://rest.uniprot.org/x",
		"https://example.org/x",
		"https://user:pw@rest.uniprot.org/x",
		"https://rest.uniprot.org:8443/x",
		"file:///etc/passwd",
		"not a url",
	} {
		r := f.Fetch(raw, FetchOptions{})
		if r.OK || !strings.HasPrefix(r.Error, "Blocked") || r.Offline || r.Status != 0 {
			t.Errorf("%s: got %+v, want a block", raw, r)
		}
	}
	if api.count() != 0 {
		t.Fatalf("blocked addresses reached the network %d times", api.count())
	}
}

// A JSON answer is returned and saved; the next call is served from disk; NoCache downloads again.
func TestFetchSavesAndReuses(t *testing.T) {
	api := newFakeAPI(t, okJSON)
	f := api.fetcher(t)
	first := f.Fetch(uniprotURL, FetchOptions{Group: "TP53"})
	if !first.OK || first.Cached || first.Status != 200 || string(first.Data) != `{"gene": "TP53"}` {
		t.Fatalf("first: %+v", first)
	}
	second := f.Fetch(uniprotURL, FetchOptions{Group: "TP53"})
	// Saved JSON is stored compactly (like the Electron app's JSON.stringify), so compare that form.
	if !second.OK || !second.Cached || second.Stale || string(second.Data) != `{"gene":"TP53"}` {
		t.Fatalf("second: %+v", second)
	}
	if api.count() != 1 {
		t.Fatalf("server hit %d times, want 1", api.count())
	}
	refreshed := f.Fetch(uniprotURL, FetchOptions{Group: "TP53", NoCache: true})
	if !refreshed.OK || refreshed.Cached || api.count() != 2 {
		t.Fatalf("refresh: %+v, hits %d", refreshed, api.count())
	}
	if groups := f.cache.ListGroups(); len(groups) != 1 || groups[0].Group != "TP53" {
		t.Fatalf("saved under %+v, want TP53", groups)
	}
}

// The request carries our User-Agent and Accept headers; POST bodies are sent as JSON and are
// part of the saved-data key.
func TestFetchHeadersAndPost(t *testing.T) {
	api := newFakeAPI(t, okJSON)
	f := api.fetcher(t)
	gnomad := "https://gnomad.broadinstitute.org/api"
	a := f.Fetch(gnomad, FetchOptions{Method: "POST", Body: `{"query":"a"}`})
	b := f.Fetch(gnomad, FetchOptions{Method: "POST", Body: `{"query":"b"}`})
	if !a.OK || !b.OK || a.Cached || b.Cached || api.count() != 2 {
		t.Fatalf("a=%+v b=%+v hits=%d", a, b, api.count())
	}
	h := api.hits[0]
	if h.method != "POST" || h.body != `{"query":"a"}` || h.header.Get("Content-Type") != "application/json" {
		t.Fatalf("unexpected request %+v", h)
	}
	if h.header.Get("User-Agent") != "VariantScope/test" || !strings.Contains(h.header.Get("Accept"), "application/json") {
		t.Fatalf("unexpected headers %v", h.header)
	}
}

// Text responses come back as a JSON string; invalid JSON is an error that keeps the status.
func TestFetchTextAndInvalidJSON(t *testing.T) {
	api := newFakeAPI(t, func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, "<xml/>") })
	f := api.fetcher(t)
	text := f.Fetch(uniprotURL, FetchOptions{ResponseType: "text"})
	var s string
	if !text.OK || json.Unmarshal(text.Data, &s) != nil || s != "<xml/>" {
		t.Fatalf("text: %+v", text)
	}
	bad := f.Fetch(uniprotURL+"&x=1", FetchOptions{})
	if bad.OK || bad.Status != 200 || bad.Error != "The server did not return valid JSON." {
		t.Fatalf("invalid json: %+v", bad)
	}
}

// 404 is returned at once; 503 is retried once and the second answer is used.
func TestFetchStatusAndRetry(t *testing.T) {
	retryDelay = 10 * time.Millisecond
	t.Cleanup(func() { retryDelay = retryDelayDefault })

	notFound := newFakeAPI(t, func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(404) })
	r := notFound.fetcher(t).Fetch(uniprotURL, FetchOptions{})
	if r.OK || r.Status != 404 || r.Error != "HTTP 404" || notFound.count() != 1 {
		t.Fatalf("404: %+v hits=%d", r, notFound.count())
	}

	var calls int
	var mu sync.Mutex
	flaky := newFakeAPI(t, func(w http.ResponseWriter, req *http.Request) {
		mu.Lock()
		calls++
		n := calls
		mu.Unlock()
		if n == 1 {
			w.WriteHeader(503)
			return
		}
		okJSON(w, req)
	})
	r = flaky.fetcher(t).Fetch(uniprotURL, FetchOptions{})
	if !r.OK || flaky.count() != 2 {
		t.Fatalf("retry: %+v hits=%d", r, flaky.count())
	}
}

// Redirects are refused (never followed to another host) and are not reported as offline.
func TestFetchRefusesRedirects(t *testing.T) {
	api := newFakeAPI(t, func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "https://example.org/", http.StatusFound)
	})
	r := api.fetcher(t).Fetch(uniprotURL, FetchOptions{})
	if r.OK || r.Offline || !strings.HasPrefix(r.Error, "Blocked") || api.count() != 1 {
		t.Fatalf("redirect: %+v hits=%d", r, api.count())
	}
}

// Answers over the size limit are refused and not retried.
func TestFetchSizeLimit(t *testing.T) {
	maxBodyBytes = 1000
	t.Cleanup(func() { maxBodyBytes = maxBodyBytesDefault })
	api := newFakeAPI(t, func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, `"`+strings.Repeat("a", 2000)+`"`)
	})
	r := api.fetcher(t).Fetch(uniprotURL, FetchOptions{})
	if r.OK || r.Offline || r.Error != "Response too large." || api.count() != 1 {
		t.Fatalf("too large: %+v hits=%d", r, api.count())
	}
}

// Requests to NCBI start at least 340 ms apart (its limit is 3 a second without a key).
func TestFetchSpacesNCBIRequests(t *testing.T) {
	api := newFakeAPI(t, okJSON)
	f := api.fetcher(t)
	var wg sync.WaitGroup
	for i := 0; i < 3; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			f.Fetch("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=clinvar&n="+string(rune('a'+i)), FetchOptions{})
		}(i)
	}
	wg.Wait()
	if api.count() != 3 {
		t.Fatalf("hits %d, want 3", api.count())
	}
	for i := 1; i < 3; i++ {
		if gap := api.hits[i].at.Sub(api.hits[i-1].at); gap < 330*time.Millisecond {
			t.Fatalf("requests %d and %d were %v apart, want at least 340 ms", i-1, i, gap)
		}
	}
}

// When the server cannot be reached the answer says offline (and was retried once).
func TestFetchOffline(t *testing.T) {
	retryDelay = 10 * time.Millisecond
	t.Cleanup(func() { retryDelay = retryDelayDefault })
	refused := &http.Transport{
		DialContext: func(ctx context.Context, network, _ string) (net.Conn, error) {
			return (&net.Dialer{}).DialContext(ctx, network, "127.0.0.1:1") // nothing listens here
		},
	}
	f := NewFetcher(NewDiskCache(t.TempDir()), "VariantScope/test", refused)
	r := f.Fetch(uniprotURL, FetchOptions{})
	if r.OK || !r.Offline || r.Status != 0 {
		t.Fatalf("offline: %+v", r)
	}
}

// We ask for "gzip, deflate" ourselves and unpack both; plain answers still work.
func TestFetchDecompresses(t *testing.T) {
	compress := map[string]func([]byte) []byte{
		"gzip": func(b []byte) []byte {
			var buf bytes.Buffer
			w := gzip.NewWriter(&buf)
			_, _ = w.Write(b)
			_ = w.Close()
			return buf.Bytes()
		},
		"deflate": func(b []byte) []byte {
			var buf bytes.Buffer
			w := zlib.NewWriter(&buf)
			_, _ = w.Write(b)
			_ = w.Close()
			return buf.Bytes()
		},
	}
	for name, pack := range compress {
		api := newFakeAPI(t, func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Content-Encoding", name)
			_, _ = w.Write(pack([]byte(`{"ok":true}`)))
		})
		r := api.fetcher(t).Fetch(uniprotURL, FetchOptions{})
		if !r.OK || string(r.Data) != `{"ok":true}` {
			t.Fatalf("%s: %+v", name, r)
		}
		if got := api.hits[0].header.Get("Accept-Encoding"); got != "gzip, deflate" {
			t.Fatalf("Accept-Encoding sent = %q", got)
		}
	}
	odd := newFakeAPI(t, func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Encoding", "br")
		_, _ = w.Write([]byte("xx"))
	})
	if r := odd.fetcher(t).Fetch(uniprotURL, FetchOptions{}); r.OK || r.Offline {
		t.Fatalf("unknown encoding should fail clearly: %+v", r)
	}
}
