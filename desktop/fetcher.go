package main

// Fetches data from the allowlisted public APIs for the page: https only, a 20 s timeout, one
// retry, a 25 MB size limit, a minimum gap between requests to the same host, no redirects, and
// saved responses on disk. Same behaviour as the Electron app had (VariantScope up to 0.6.0).

import (
	"bytes"
	"compress/gzip"
	"compress/zlib"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const (
	requestTimeout      = 20 * time.Second
	maxBodyBytesDefault = 25 * 1024 * 1024 // the largest real response is about 1.5 MB
	retryDelayDefault   = 1600 * time.Millisecond
	// Minimum gap between request starts to one host. NCBI allows 3 requests a second without a key.
	ncbiInterval    = 340 * time.Millisecond
	defaultInterval = 100 * time.Millisecond
)

// Size limit and retry wait (variables so tests can make them small).
var (
	maxBodyBytes int64 = maxBodyBytesDefault
	retryDelay         = retryDelayDefault
)

// errTooLarge marks a response that went over the size limit (not retried, not "offline").
var errTooLarge = errors.New("Response too large.")

// FetchOptions are the request settings the page may pass to FetchJSON.
type FetchOptions struct {
	Method       string `json:"method"`
	Body         string `json:"body"`
	ResponseType string `json:"responseType"`
	NoCache      bool   `json:"noCache"`
	Group        string `json:"group"`
}

// FetchResult is the answer the page gets, in the same shape the Electron app returned.
type FetchResult struct {
	OK        bool            `json:"ok"`
	Status    int             `json:"status,omitempty"`
	Data      json.RawMessage `json:"data,omitempty"`
	Cached    bool            `json:"cached"`
	Stale     bool            `json:"stale,omitempty"`
	FetchedAt int64           `json:"fetchedAt,omitempty"`
	Offline   bool            `json:"offline,omitempty"`
	Error     string          `json:"error,omitempty"`
}

// Fetcher does the network requests and keeps the per-host request spacing.
type Fetcher struct {
	client    *http.Client
	cache     *DiskCache
	userAgent string

	mu    sync.Mutex
	hosts map[string]*hostSlot
}

// hostSlot spaces out requests to one host: one waiter at a time, in arrival order.
type hostSlot struct {
	mu        sync.Mutex
	lastStart time.Time
}

// Creates a fetcher. transport may be nil (the normal internet); tests pass their own.
func NewFetcher(cache *DiskCache, userAgent string, transport http.RoundTripper) *Fetcher {
	if transport == nil {
		transport = http.DefaultTransport
	}
	return &Fetcher{
		client: &http.Client{
			Transport: transport,
			Timeout:   requestTimeout,
			// Redirects are refused so a response can never send us to a host outside the allowlist.
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return errors.New("Blocked: redirects are not followed.")
			},
		},
		cache:     cache,
		userAgent: userAgent,
		hosts:     map[string]*hostSlot{},
	}
}

// Waits for this host's turn so requests to it start at least the minimum gap apart.
func (f *Fetcher) acquireSlot(host string) {
	f.mu.Lock()
	slot := f.hosts[host]
	if slot == nil {
		slot = &hostSlot{}
		f.hosts[host] = slot
	}
	f.mu.Unlock()

	interval := defaultInterval
	if host == "eutils.ncbi.nlm.nih.gov" {
		interval = ncbiInterval
	}
	slot.mu.Lock()
	defer slot.mu.Unlock()
	if wait := time.Until(slot.lastStart.Add(interval)); wait > 0 {
		time.Sleep(wait)
	}
	slot.lastStart = time.Now()
}

// Sends one request and reads the body up to the size limit; returns the status and body.
func (f *Fetcher) requestOnce(href, method, body string) (int, []byte, error) {
	var reader io.Reader
	if method == http.MethodPost {
		reader = strings.NewReader(body)
	}
	ctx, cancel := context.WithTimeout(context.Background(), requestTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, method, href, reader)
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("User-Agent", f.userAgent)
	req.Header.Set("Accept", "application/json, text/plain, */*")
	// Asked for explicitly (so Go does not add its own "gzip"): UniProt compresses its answer
	// twice when a request accepts exactly "gzip", but once for "gzip, deflate" like a browser.
	req.Header.Set("Accept-Encoding", "gzip, deflate")
	if method == http.MethodPost {
		req.Header.Set("Content-Type", "application/json")
	}
	res, err := f.client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer res.Body.Close()
	decoded, err := decodedBody(res)
	if err != nil {
		return 0, nil, err
	}
	data, err := io.ReadAll(io.LimitReader(decoded, maxBodyBytes+1))
	if err != nil {
		return 0, nil, err
	}
	if int64(len(data)) > maxBodyBytes {
		return 0, nil, errTooLarge
	}
	return res.StatusCode, data, nil
}

// Unpacks a compressed answer (gzip or deflate); an uncompressed answer is read as it is.
func decodedBody(res *http.Response) (io.Reader, error) {
	switch strings.ToLower(strings.TrimSpace(res.Header.Get("Content-Encoding"))) {
	case "", "identity":
		return res.Body, nil
	case "gzip", "x-gzip":
		return gzip.NewReader(res.Body)
	case "deflate":
		return zlib.NewReader(res.Body)
	default:
		return nil, fmt.Errorf("Blocked: unsupported content encoding %q.", res.Header.Get("Content-Encoding"))
	}
}

// Sends a request with one retry (network errors, 429 and 5xx answers).
func (f *Fetcher) requestWithRetry(host, href, method, body string) (int, []byte, error) {
	for attempt := 0; ; attempt++ {
		f.acquireSlot(host)
		status, data, err := f.requestOnce(href, method, body)
		if err == nil && status != 429 && status < 500 {
			return status, data, nil
		}
		if attempt == 1 || errors.Is(err, errTooLarge) || isBlocked(err) {
			return status, data, err
		}
		time.Sleep(retryDelay)
	}
}

// Reports whether an error is one of our own refusals (not a network problem).
func isBlocked(err error) bool {
	return err != nil && strings.Contains(err.Error(), "Blocked:")
}

// Reports whether an error means the network or the server could not be reached.
func isOffline(err error) bool {
	if err == nil || errors.Is(err, errTooLarge) || isBlocked(err) {
		return false
	}
	var netErr net.Error
	var dnsErr *net.DNSError
	var opErr *net.OpError
	return errors.As(err, &netErr) || errors.As(err, &dnsErr) || errors.As(err, &opErr) ||
		errors.Is(err, context.DeadlineExceeded)
}

// Turns an error into a short message for the page (without the Go call details).
func errorMessage(err error) string {
	switch {
	case errors.Is(err, errTooLarge):
		return errTooLarge.Error()
	case isBlocked(err):
		msg := err.Error()
		return msg[strings.Index(msg, "Blocked:"):]
	case errors.Is(err, context.DeadlineExceeded) || strings.Contains(err.Error(), "Client.Timeout"):
		return "The request timed out."
	case isOffline(err):
		return "Could not reach the server (no internet connection?)."
	}
	return "Network error."
}

// Fetch is the whole request: allowlist check, saved copy, download, validation and saving.
func (f *Fetcher) Fetch(raw string, opts FetchOptions) FetchResult {
	u, blocked := checkAPIURL(raw)
	if u == nil {
		return FetchResult{OK: false, Error: blocked}
	}
	method := http.MethodGet
	body := ""
	if opts.Method == http.MethodPost {
		method = http.MethodPost
		body = opts.Body
	}
	href := browserHref(u)
	key := method + "\n" + href + "\n" + body
	// The gene this request belongs to (a safe tag, or none), so its files can be found later.
	group := ""
	if isValidGroup(opts.Group) {
		group = opts.Group
	}

	// Saved data of any age is served right away; Stale marks it as out of date. "Refresh" sends
	// NoCache to skip the saved copy and download it again.
	if !opts.NoCache {
		if entry, stale, ok := f.cache.Get(key, group); ok {
			return FetchResult{OK: true, Status: entry.Status, Data: entry.Data, Cached: true,
				Stale: stale, FetchedAt: entry.FetchedAt}
		}
	}

	status, raw2, err := f.requestWithRetry(strings.ToLower(u.Hostname()), href, method, body)
	if err != nil {
		return FetchResult{OK: false, Offline: isOffline(err), Error: errorMessage(err)}
	}
	if status < 200 || status >= 300 {
		return FetchResult{OK: false, Status: status, Error: fmt.Sprintf("HTTP %d", status)}
	}
	var data json.RawMessage
	if opts.ResponseType == "text" {
		data, _ = json.Marshal(string(raw2))
	} else {
		trimmed := bytes.TrimSpace(raw2)
		if !json.Valid(trimmed) {
			return FetchResult{OK: false, Status: status, Error: "The server did not return valid JSON."}
		}
		data = trimmed
	}
	_ = f.cache.Set(key, group, status, data) // a failed save must not fail the request
	return FetchResult{OK: true, Status: status, Data: data, Cached: false, FetchedAt: time.Now().UnixMilli()}
}
