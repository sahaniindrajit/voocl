package telemetry

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"testing"
	"testing/synctest"
	"time"
)

// recorder answers requests without a network, which synctest needs.
type recorder struct {
	status int
	bodies []string
}

func (r *recorder) RoundTrip(req *http.Request) (*http.Response, error) {
	body, err := io.ReadAll(req.Body)
	if err != nil {
		return nil, err
	}
	r.bodies = append(r.bodies, string(body))
	return &http.Response{StatusCode: r.status, Body: http.NoBody, Request: req}, nil
}

type setup struct {
	*Pinger
	server  *recorder
	allowed bool
}

func newSetup(t *testing.T, url string) *setup {
	t.Helper()
	s := &setup{server: &recorder{status: http.StatusNoContent}, allowed: true}
	s.Pinger = New(Options{
		URL: url, Dir: t.TempDir(), Version: "1.2.3", Allowed: func() bool { return s.allowed },
		Logger: slog.New(slog.DiscardHandler), Client: &http.Client{Transport: s.server},
	})
	return s
}

// runFor runs the pinger for some time, as if Voocl was open that long.
func (s *setup) runFor(t *testing.T, d time.Duration) {
	t.Helper()
	synctest.Test(t, func(t *testing.T) {
		done := make(chan struct{})
		ctx := t.Context()
		go func() { s.Run(ctx); close(done) }()
		time.Sleep(d)
	})
}

func TestPayload(t *testing.T) {
	s := newSetup(t, "https://count.example")
	s.runFor(t, time.Minute)
	if len(s.server.bodies) != 1 {
		t.Fatalf("sent %d pings, want 1", len(s.server.bodies))
	}
	var got map[string]string
	if err := json.Unmarshal([]byte(s.server.bodies[0]), &got); err != nil {
		t.Fatal(err)
	}
	id := got["installId"]
	if !regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`).MatchString(id) {
		t.Errorf("installId = %q, want a random UUID", id)
	}
	if len(got) != 4 || got["version"] != "1.2.3" || got["os"] != runtime.GOOS || (got["osVersion"] == "") != (runtime.GOOS != "windows" && runtime.GOOS != "linux") {
		t.Errorf("sent %v, want only ID, version and system", got)
	}
}

func TestHowOften(t *testing.T) {
	tests := []struct {
		name    string
		url     string
		status  int
		allowed bool
		runFor  time.Duration
		want    int
	}{
		{"once a day", "https://count.example", http.StatusNoContent, true, 23 * time.Hour, 1},
		{"again the next day", "https://count.example", http.StatusNoContent, true, 49*time.Hour + time.Minute, 3},
		{"not allowed", "https://count.example", http.StatusNoContent, false, 49 * time.Hour, 0},
		{"no address", "", http.StatusNoContent, true, 49 * time.Hour, 0},
		{"failures are tried again", "https://count.example", http.StatusBadGateway, true, 2*time.Hour + time.Minute, 3},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := newSetup(t, tt.url)
			s.server.status, s.allowed = tt.status, tt.allowed
			s.runFor(t, tt.runFor)
			if len(s.server.bodies) != tt.want {
				t.Errorf("sent %d pings, want %d", len(s.server.bodies), tt.want)
			}
		})
	}
}

func TestRestartKeepsID(t *testing.T) {
	s := newSetup(t, "https://count.example")
	s.runFor(t, 25*time.Hour)
	s.runFor(t, time.Minute) // a restart, whose fake clock starts at the first day again
	if n := len(s.server.bodies); n < 2 {
		t.Fatalf("sent %d pings, want at least 2", n)
	}
	for _, body := range s.server.bodies[1:] {
		if body != s.server.bodies[0] {
			t.Errorf("sent %s, then %s; want the same ID", s.server.bodies[0], body)
		}
	}
}

func TestDamagedFile(t *testing.T) {
	s := newSetup(t, "https://count.example")
	path := filepath.Join(s.opts.Dir, fileName)
	if err := os.WriteFile(path, []byte("{"), 0o600); err != nil {
		t.Fatal(err)
	}
	s.runFor(t, time.Minute)
	saved, err := os.ReadFile(path)
	if err != nil || len(s.server.bodies) != 1 || !strings.Contains(string(saved), "lastPing") {
		t.Errorf("sent %d pings, saved %s (%v); want a new ID", len(s.server.bodies), saved, err)
	}
}
