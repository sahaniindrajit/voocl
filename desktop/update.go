package desktop

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"time"

	"github.com/wailsapp/wails/v3/pkg/updater"
	"github.com/wailsapp/wails/v3/pkg/updater/providers/github"

	"github.com/sahaniindrajit/voocl/internal/update"
)

const (
	repository  = "sahaniindrajit/voocl"
	checksums   = "checksums.txt"
	updateLimit = 15 * time.Minute // for a download on a slow connection
)

// releases are the versions on GitHub.
type releases struct{ wails *updater.Updater }

// newReleases connects Wails' updater, which replaces the app's file while it
// isn't running.
func newReleases(u *updater.Updater, version string) (*releases, error) {
	source, err := github.New(github.Config{
		Repository:    repository,
		BaseURL:       testURL("VOOCL_UPDATE_URL"),
		ChecksumAsset: checksums,
		HTTPClient:    &http.Client{Timeout: updateLimit},
		AssetMatcher:  func(_ updater.CheckRequest, assets []github.ReleaseAsset) int { return findAsset(assets) },
	})
	if err != nil {
		return nil, fmt.Errorf("set up updates: %w", err)
	}
	if err := u.Init(updater.Config{CurrentVersion: version, Providers: []updater.Provider{source}, Window: updater.WindowNone}); err != nil {
		return nil, fmt.Errorf("set up updates: %w", err)
	}
	return &releases{u}, nil
}

// findAsset returns the index of the app for this system, or -1. Releases are
// built for 64-bit Intel and AMD; Windows on ARM runs those too.
func findAsset(assets []github.ReleaseAsset) int {
	return slices.IndexFunc(assets, func(a github.ReleaseAsset) bool { return a.Name == updateFile })
}

// Check implements update.Source.
func (r *releases) Check(ctx context.Context) (string, error) {
	rel, err := r.wails.Check(ctx)
	if err != nil {
		return "", fmt.Errorf("check for a new version: %w", err)
	}
	if rel == nil {
		return "", nil
	}
	if rel.Verification == nil || len(rel.Verification.Digest) == 0 {
		return "", errors.New("the new version has no checksum")
	}
	return rel.Version, nil
}

// Download implements update.Source.
func (r *releases) Download(ctx context.Context) error {
	if err := r.wails.DownloadAndInstall(ctx); err != nil {
		return fmt.Errorf("download the new version: %w", err)
	}
	return nil
}

// startUpdates looks for new versions until ctx is canceled, if this copy
// updates itself.
func (d *desktop) startUpdates(ctx context.Context) {
	if d.opts.Version == DevVersion || !updatesItself() {
		return
	}
	source, err := newReleases(d.app.Updater, d.opts.Version)
	if err != nil {
		d.log.Error("start looking for new versions", "error", err)
		return
	}
	d.updates = update.New(update.Options{
		Source: source, Logger: d.log, Delay: testDelay("VOOCL_UPDATE_DELAY"),
		OnReady: d.onUpdateReady,
	})
	go d.updates.Run(ctx)
}

func (d *desktop) onUpdateReady(version string) {
	d.app.Event.Emit(eventUpdate, version)
	d.tray.changed()
}

// UpdateReady returns the version that RestartToUpdate installs, or "".
func (d *desktop) UpdateReady() string {
	if d.updates == nil {
		return ""
	}
	return d.updates.Ready()
}

// RestartToUpdate ends Voocl, installs the new version and starts it.
func (d *desktop) RestartToUpdate(ctx context.Context) error {
	d.log.Info("updating", "version", d.UpdateReady())
	if err := startOutside(func() error { return d.app.Updater.Restart(ctx) }); err != nil {
		return fmt.Errorf("restart to update: %w", err)
	}
	return nil
}
