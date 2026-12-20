package telemetry

import (
	"bytes"
	"cmp"
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"time"
)

const (
	fileName     = "install.json"
	day          = 24 * time.Hour
	checkEvery   = time.Hour
	firstCheck   = 30 * time.Second // after the start, which it shouldn't slow down
	requestLimit = 15 * time.Second
)

// Options configures a Pinger.
type Options struct {
	// URL is where pings go. Nothing is sent if it's empty.
	URL string
	// Dir is the folder for the random install ID.
	Dir string
	// Version is the version of Voocl.
	Version string
	// Allowed reports whether the user allows it right now.
	Allowed func() bool
	Logger  *slog.Logger
	// Client is http.DefaultClient if nil.
	Client *http.Client
}

// Pinger sends a ping a day.
type Pinger struct{ opts Options }

// New returns a Pinger. It does nothing until Run.
func New(opts Options) *Pinger {
	opts.Client = cmp.Or(opts.Client, http.DefaultClient)
	return &Pinger{opts}
}

// install is the content of the file.
type install struct {
	ID       string    `json:"installId"`
	LastPing time.Time `json:"lastPing"`
}

// ping is everything that's sent.
type ping struct {
	InstallID string `json:"installId"`
	Version   string `json:"version"`
	OS        string `json:"os"`
	OSVersion string `json:"osVersion"`
}

// Run sends pings until ctx is canceled.
func (p *Pinger) Run(ctx context.Context) {
	if p.opts.URL == "" {
		return
	}
	timer := time.NewTimer(firstCheck)
	defer timer.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-timer.C:
		}
		if err := p.pingIfDue(ctx); err != nil && ctx.Err() == nil {
			p.opts.Logger.Debug("count install", "error", err) // not worth more: it tries again
		}
		timer.Reset(checkEvery)
	}
}

func (p *Pinger) pingIfDue(ctx context.Context) error {
	if !p.opts.Allowed() {
		return nil
	}
	in, err := p.load()
	if err != nil {
		return err
	}
	// A last ping in the future means the clock was wrong then.
	if since := time.Since(in.LastPing); since >= 0 && since < day {
		return nil
	}
	if err := p.send(ctx, in.ID); err != nil {
		return err
	}
	in.LastPing = time.Now().UTC()
	return p.save(in)
}

func (p *Pinger) send(ctx context.Context, id string) error {
	ctx, cancel := context.WithTimeout(ctx, requestLimit)
	defer cancel()
	body, err := json.Marshal(ping{id, p.opts.Version, runtime.GOOS, osVersion()})
	if err != nil {
		return fmt.Errorf("encode ping: %w", err)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, p.opts.URL, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("create ping: %w", err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := p.opts.Client.Do(req)
	if err != nil {
		return fmt.Errorf("send ping: %w", err)
	}
	_ = resp.Body.Close() // the answer has no content
	if resp.StatusCode >= http.StatusMultipleChoices {
		return fmt.Errorf("send ping: HTTP %d", resp.StatusCode)
	}
	return nil
}

// load reads the install ID, or creates one.
func (p *Pinger) load() (install, error) {
	data, err := os.ReadFile(filepath.Join(p.opts.Dir, fileName))
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return install{}, fmt.Errorf("read install ID: %w", err)
	}
	var in install
	if err == nil && json.Unmarshal(data, &in) == nil && in.ID != "" {
		return in, nil
	}
	in = install{ID: newID()}
	return in, p.save(in) // before sending, so a failure doesn't count twice
}

func (p *Pinger) save(in install) error {
	data, err := json.Marshal(in)
	if err != nil {
		return fmt.Errorf("encode install ID: %w", err)
	}
	if err := os.WriteFile(filepath.Join(p.opts.Dir, fileName), data, 0o600); err != nil {
		return fmt.Errorf("save install ID: %w", err)
	}
	return nil
}

// newID returns a random UUID (version 4).
func newID() string {
	var b [16]byte
	_, _ = rand.Read(b[:]) // never fails
	b[6] = b[6]&0x0f | 0x40
	b[8] = b[8]&0x3f | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:])
}
