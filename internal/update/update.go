package update

import (
	"cmp"
	"context"
	"log/slog"
	"sync"
	"time"
)

const (
	defaultDelay    = time.Minute
	defaultInterval = 6 * time.Hour
)

// Source finds and downloads new versions.
type Source interface {
	// Check returns the newest version, or "" if this one is up to date.
	Check(ctx context.Context) (string, error)
	// Download gets the version that Check found and verifies it.
	Download(ctx context.Context) error
}

// Options configures an Updater.
type Options struct {
	Source Source
	// OnReady is called with a version that can be installed now.
	OnReady func(version string)
	Logger  *slog.Logger

	// Delay is the time from the start to the first check. Starting Voocl
	// shouldn't compete with it. A minute by default.
	Delay time.Duration
	// Interval is the time between checks. Six hours by default.
	Interval time.Duration
}

// Updater keeps the newest version ready to install.
type Updater struct {
	opts Options

	mu    sync.Mutex
	ready string
}

// New returns an Updater. It does nothing until Run.
func New(opts Options) *Updater {
	opts.Delay = cmp.Or(opts.Delay, defaultDelay)
	opts.Interval = cmp.Or(opts.Interval, defaultInterval)
	return &Updater{opts: opts}
}

// Run looks for new versions until ctx is canceled.
func (u *Updater) Run(ctx context.Context) {
	timer := time.NewTimer(u.opts.Delay)
	defer timer.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-timer.C:
		}
		if err := u.update(ctx); err != nil && ctx.Err() == nil {
			// Often there's just no internet. The next check tries again.
			u.opts.Logger.Warn("look for a new version", "error", err)
		}
		timer.Reset(u.opts.Interval)
	}
}

// Ready returns the version that can be installed, or "".
func (u *Updater) Ready() string {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.ready
}

func (u *Updater) update(ctx context.Context) error {
	version, err := u.opts.Source.Check(ctx)
	if err != nil || version == "" || version == u.Ready() {
		return err
	}
	// Downloading replaces an older version that was ready.
	u.setReady("")
	if err := u.opts.Source.Download(ctx); err != nil {
		return err
	}
	u.setReady(version)
	u.opts.Logger.Info("new version is ready", "version", version)
	u.opts.OnReady(version)
	return nil
}

func (u *Updater) setReady(version string) {
	u.mu.Lock()
	defer u.mu.Unlock()
	u.ready = version
}
