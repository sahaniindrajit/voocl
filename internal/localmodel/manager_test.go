package localmodel

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

// testArchive is a .tar.bz2 file with one folder that has runtime.lib
// ("library"), big.bin (100,000 times "x"), small.txt ("small") and
// readme.txt. Go can't write bzip2, so it was made with tar.
const testArchive = "QlpoOTFBWSZTWYVjKuIAAVh/hOmAAkBEAf+AAAI4Rnav3mAAAIFIMAEYKDSIAAAAAABoGANNDRoxGQDQAaGCKRNEmymZQYg009T1MmI00f3MfbhI0FWnwIahm6cd8xXpaiAbNeyJZ7yoLiQkx7iflOIHMjqGFEkIQsh5jIfnpwwMNU4gIjMF9w6bgEN2OOOWWAhkMDblnGIiJDAbBqGlFpBBKDdoGdlKSnrzBIvJnvYDhOwbAtCsroUqV8Tkbh8+IY75cStoT5DtTawboEkGGSQ0PBI1iZDoBIALr5lBvmwUCTsoL0EdRM9w2jyIHAeveX/w16yDqAgNsgFBCmhRJAID/i7kinChIQrGVcQ="

// server serves the test files and can misbehave.
type server struct {
	*httptest.Server

	mu       sync.Mutex
	files    map[string][]byte
	requests []string // path and Range header
	// behave handles a request instead of the normal answer if it returns
	// true. n counts the requests for the path from 1.
	behave func(w http.ResponseWriter, r *http.Request, n int) bool
	counts map[string]int
}

func newServer(t *testing.T) *server {
	t.Helper()
	tarball, err := base64.StdEncoding.DecodeString(testArchive)
	if err != nil {
		t.Fatal(err)
	}
	s := &server{counts: map[string]int{}, files: map[string][]byte{
		"/big.bin":         bytes.Repeat([]byte("x"), 100_000),
		"/small.txt":       []byte("small"),
		"/archive.tar.bz2": tarball,
	}}
	s.Server = httptest.NewServer(s)
	t.Cleanup(s.Close)
	return s
}

func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	s.counts[r.URL.Path]++
	n, data, behave := s.counts[r.URL.Path], s.files[r.URL.Path], s.behave
	s.requests = append(s.requests, strings.TrimSpace(r.URL.Path+" "+r.Header.Get("Range")))
	s.mu.Unlock()
	if behave != nil && behave(w, r, n) {
		return
	}
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(data))
}

func (s *server) download(name string) download {
	sum := sha256.Sum256(s.files[name])
	return download{s.URL + name, int64(len(s.files[name])), hex.EncodeToString(sum[:])}
}

func newManager(t *testing.T, s *server) *Manager {
	t.Helper()
	m, err := New(Options{Dir: filepath.Join(t.TempDir(), "Jörg #1", "models")})
	if err != nil {
		t.Fatal(err)
	}
	m.supported = true
	m.files = bundle{
		modelDir: "model", runtimeDir: "runtime",
		model:         []file{{"big.bin", s.download("/big.bin")}, {"small.txt", s.download("/small.txt")}},
		modelFallback: archive{s.download("/archive.tar.bz2"), map[string]int64{"big.bin": 100_000, "small.txt": 5}},
		runtime:       archive{s.download("/archive.tar.bz2"), map[string]int64{"runtime.lib": 7}},
	}
	m.fetcher.pause = func(int) time.Duration { return time.Millisecond }
	return m
}

func checkInstalled(t *testing.T, m *Manager) {
	t.Helper()
	if st := m.Status(); st.State != StateReady || st.Done != st.Total {
		t.Errorf("Status() = %+v, want ready", st)
	}
	var names []string
	for _, dir := range []string{m.ModelDir(), m.RuntimeDir()} {
		entries, err := os.ReadDir(dir)
		if err != nil {
			t.Fatal(err)
		}
		for _, e := range entries {
			names = append(names, e.Name())
		}
	}
	if want := []string{"big.bin", "small.txt", "runtime.lib"}; !slices.Equal(names, want) {
		t.Errorf("files = %v, want exactly %v", names, want)
	}
	if data, err := os.ReadFile(filepath.Join(m.ModelDir(), "big.bin")); err != nil || !bytes.Equal(data, bytes.Repeat([]byte("x"), 100_000)) {
		t.Errorf("big.bin has the wrong content (%d bytes, %v)", len(data), err)
	}
}

// cutOff sends part of a file and then breaks the connection.
func cutOff(w http.ResponseWriter, data []byte) {
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	_, _ = w.Write(data[:len(data)/2])
	panic(http.ErrAbortHandler)
}

func TestDownload(t *testing.T) {
	big := bytes.Repeat([]byte("x"), 100_000)
	tests := []struct {
		name   string
		behave func(w http.ResponseWriter, r *http.Request, n int) bool
		// want are requests that must have been made.
		want []string
	}{
		{"everything works", nil, []string{"/big.bin", "/small.txt"}},
		{"continues after a broken connection", func(w http.ResponseWriter, r *http.Request, n int) bool {
			if r.URL.Path != "/big.bin" || n > 1 {
				return false
			}
			cutOff(w, big)
			return true
		}, []string{"/big.bin", "/big.bin bytes="}},
		{"server ignores the range", func(w http.ResponseWriter, r *http.Request, n int) bool {
			if r.URL.Path != "/big.bin" {
				return false
			}
			if n == 1 {
				cutOff(w, big)
			}
			_, _ = w.Write(big)
			return true
		}, nil},
		{"server errors at first", func(w http.ResponseWriter, _ *http.Request, n int) bool {
			if n < attempts {
				w.WriteHeader(http.StatusServiceUnavailable)
			}
			return n < attempts
		}, nil},
		{"damaged once", func(w http.ResponseWriter, r *http.Request, n int) bool {
			if r.URL.Path != "/big.bin" || n > 1 {
				return false
			}
			_, _ = w.Write(bytes.Repeat([]byte("y"), len(big)))
			return true
		}, nil},
		{"source is gone", func(w http.ResponseWriter, r *http.Request, _ int) bool {
			if r.URL.Path != "/big.bin" {
				return false
			}
			w.WriteHeader(http.StatusNotFound)
			return true
		}, []string{"/archive.tar.bz2"}},
		{"source has other files", func(w http.ResponseWriter, r *http.Request, _ int) bool {
			if r.URL.Path != "/big.bin" {
				return false
			}
			_, _ = w.Write(bytes.Repeat([]byte("y"), len(big)))
			return true
		}, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := newServer(t)
			s.behave = tt.behave
			m := newManager(t, s)
			if st := m.Status(); st.State != StateMissing || st.Done != 0 {
				t.Errorf("Status() before = %+v, want missing", st)
			}
			if err := m.Download(t.Context()); err != nil {
				t.Fatalf("Download() = %v", err)
			}
			checkInstalled(t, m)
			for _, want := range tt.want {
				if !slices.ContainsFunc(s.requests, func(r string) bool { return strings.HasPrefix(r, want) }) {
					t.Errorf("requests %q don't include %q", s.requests, want)
				}
			}
			before := len(s.requests)
			if err := m.Download(t.Context()); err != nil || len(s.requests) != before {
				t.Errorf("second Download() = %v with %d requests, want nothing to do", err, len(s.requests)-before)
			}
		})
	}
}

func TestDownloadFails(t *testing.T) {
	tests := []struct {
		name   string
		behave func(w http.ResponseWriter, r *http.Request, n int) bool
		want   error
	}{
		{"no connection", func(http.ResponseWriter, *http.Request, int) bool { panic(http.ErrAbortHandler) }, ErrConnection},
		{"always damaged", func(w http.ResponseWriter, r *http.Request, _ int) bool {
			size := map[string]int{"/big.bin": 100_000, "/small.txt": 5}[r.URL.Path]
			if size == 0 {
				size = len(testArchive) * 3 / 4
			}
			_, _ = w.Write(bytes.Repeat([]byte("y"), size))
			return true
		}, ErrDamaged},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := newServer(t)
			s.behave = tt.behave
			m := newManager(t, s)
			if err := m.Download(t.Context()); !errors.Is(err, tt.want) {
				t.Errorf("Download() = %v, want %v", err, tt.want)
			}
			if m.Ready() || m.Status().State != StateMissing {
				t.Errorf("Status() = %+v, want missing", m.Status())
			}
		})
	}
}

func TestPauseAndContinue(t *testing.T) {
	s := newServer(t)
	ctx, cancel := context.WithCancel(t.Context())
	s.behave = func(w http.ResponseWriter, r *http.Request, n int) bool {
		if r.URL.Path != "/big.bin" || n > 1 {
			return false
		}
		w.Header().Set("Content-Length", "100000")
		_, _ = w.Write(bytes.Repeat([]byte("x"), 30_000))
		_ = http.NewResponseController(w).Flush()
		<-r.Context().Done()
		return true
	}
	m := newManager(t, s)
	m.opts.OnChange = func(st Status) {
		if st.State == StateDownloading && st.Done >= m.files.runtime.size+30_000 {
			cancel()
		}
	}
	m.told = time.Now().Add(-time.Hour)
	go func() { // in case progress arrived within the pause between reports
		for m.Status().Done < m.files.runtime.size+30_000 {
			time.Sleep(time.Millisecond)
		}
		cancel()
	}()
	if err := m.Download(ctx); !errors.Is(err, context.Canceled) {
		t.Fatalf("Download() = %v, want context.Canceled", err)
	}
	if st := m.Status(); st.State != StateMissing || st.Done != 30_000 {
		t.Errorf("Status() = %+v, want missing with 30000 bytes", st)
	}
	if err := m.Download(t.Context()); err != nil {
		t.Fatal(err)
	}
	checkInstalled(t, m)
	if !slices.Contains(s.requests, "/big.bin bytes=30000-") {
		t.Errorf("requests = %q, want the rest only", s.requests)
	}
}

func TestStalledConnection(t *testing.T) {
	s := newServer(t)
	s.behave = func(w http.ResponseWriter, r *http.Request, n int) bool {
		if r.URL.Path == "/big.bin" && n == 1 {
			<-r.Context().Done()
			return true
		}
		return false
	}
	m := newManager(t, s)
	m.fetcher.stall = 50 * time.Millisecond
	if err := m.Download(t.Context()); err != nil {
		t.Fatalf("Download() = %v, want a new connection after the stall", err)
	}
	checkInstalled(t, m)
}

func TestRemove(t *testing.T) {
	m := newManager(t, newServer(t))
	if err := m.Download(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := m.Remove(); err != nil {
		t.Fatal(err)
	}
	if st := m.Status(); st.State != StateMissing || st.Done != 0 {
		t.Errorf("Status() = %+v, want missing", st)
	}
	if err := m.Remove(); err != nil {
		t.Errorf("removing nothing = %v", err)
	}
}

func TestPinnedFiles(t *testing.T) {
	archives := runtimes()
	archives["fallback"] = archive{}
	b, _ := pinned()
	archives["fallback"] = b.modelFallback
	var all []download
	for _, f := range b.model {
		all = append(all, f.download)
	}
	for _, a := range archives {
		all = append(all, a.download)
	}
	for _, d := range all {
		if len(d.sha256) != 64 || d.size <= 0 || !strings.HasPrefix(d.url, "https://") {
			t.Errorf("incomplete: %+v", d)
		}
	}
	for _, system := range []string{"windows/amd64", "linux/amd64", "darwin/arm64", "darwin/amd64"} {
		if _, ok := archives[system]; !ok {
			t.Errorf("no runtime for %s", system)
		}
	}
}

// TestRealDownload fetches everything from the real servers (670 MB), so it
// only runs when VOOCL_TEST_DOWNLOAD names a folder. Files that are there
// already aren't fetched again. With VOOCL_TEST_FALLBACK=1 the model comes
// from the second source.
func TestRealDownload(t *testing.T) {
	dir := os.Getenv("VOOCL_TEST_DOWNLOAD")
	if dir == "" {
		t.Skip("VOOCL_TEST_DOWNLOAD isn't set")
	}
	m, err := New(Options{Dir: dir})
	if err != nil {
		t.Fatal(err)
	}
	if os.Getenv("VOOCL_TEST_FALLBACK") == "1" {
		for i := range m.files.model {
			m.files.model[i].url = "http://127.0.0.1:1/"
		}
	}
	if err := m.Download(t.Context()); err != nil {
		t.Fatal(err)
	}
	if !m.Ready() {
		t.Error("not ready after the download")
	}
}
