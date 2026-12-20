package localmodel

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
)

// ErrUnsupported is returned on computers there's no runtime for.
var ErrUnsupported = errors.New("local transcription isn't available for this computer")

// State says whether the model can be used.
type State string

// States of the model.
const (
	StateMissing     State = "missing"
	StateDownloading State = "downloading"
	StateReady       State = "ready"
)

// Status is the state and the progress of a download.
type Status struct {
	State State
	// Done and Total are in bytes. Done is above 0 without a download if an
	// earlier one was interrupted.
	Done, Total int64
}

// Options configures a Manager.
type Options struct {
	// Dir is the folder for all files. It's created when needed.
	Dir string
	// OnChange is called with every new Status, at most ten times a second
	// for progress. Optional.
	OnChange func(Status)
	// Logger is optional.
	Logger *slog.Logger
}

// Manager installs and removes the files.
type Manager struct {
	opts      Options
	log       *slog.Logger
	files     bundle
	supported bool
	fetcher   fetcher

	mu     sync.Mutex
	active bool
	done   int64
	told   time.Time
}

// New returns a Manager. It doesn't touch the disk or network yet.
func New(opts Options) (*Manager, error) {
	if opts.Dir == "" {
		return nil, errors.New("new model manager: folder is required")
	}
	log := opts.Logger
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	files, ok := pinned()
	return &Manager{
		opts: opts, log: log, files: files, supported: ok,
		fetcher: fetcher{
			http:  &http.Client{},
			pause: func(attempt int) time.Duration { return time.Second << min(attempt-1, 4) },
			stall: stallLimit,
		},
	}, nil
}

// ModelDir is the folder of the model's files.
func (m *Manager) ModelDir() string { return filepath.Join(m.opts.Dir, m.files.modelDir) }

// RuntimeDir is the folder of the runtime's libraries.
func (m *Manager) RuntimeDir() string { return filepath.Join(m.opts.Dir, m.files.runtimeDir) }

// Status returns the current state.
func (m *Manager) Status() Status {
	m.mu.Lock()
	active, done := m.active, m.done
	m.mu.Unlock()
	total := m.files.runtime.size
	for _, f := range m.files.model {
		total += f.size
	}
	switch {
	case active:
		return Status{State: StateDownloading, Done: min(done, total), Total: total}
	case m.Ready():
		return Status{State: StateReady, Done: total, Total: total}
	default:
		return Status{State: StateMissing, Done: min(m.present(), total), Total: total}
	}
}

// Ready reports whether all files are there. Files only get their final name
// after they were verified.
func (m *Manager) Ready() bool { return m.supported && m.modelReady() && m.runtimeReady() }

func (m *Manager) modelReady() bool {
	for _, f := range m.files.model {
		if sizeOf(filepath.Join(m.ModelDir(), f.name)) != f.size {
			return false
		}
	}
	return true
}

func (m *Manager) runtimeReady() bool {
	for name, size := range m.files.runtime.files {
		if sizeOf(filepath.Join(m.RuntimeDir(), name)) != size {
			return false
		}
	}
	return true
}

// present returns how many bytes of the model are there.
func (m *Manager) present() int64 {
	var n int64
	for _, f := range m.files.model {
		path := filepath.Join(m.ModelDir(), f.name)
		n += max(sizeOf(path), sizeOf(path+".part"))
	}
	return n
}

// Download installs whatever is missing. Canceling ctx pauses: the next call
// continues. It returns nil at once if another call is running.
func (m *Manager) Download(ctx context.Context) error {
	if !m.supported {
		return ErrUnsupported
	}
	m.mu.Lock()
	if m.active {
		m.mu.Unlock()
		return nil
	}
	m.active, m.done = true, m.present()
	m.mu.Unlock()
	m.changed()
	started := time.Now()
	err := m.install(ctx)
	m.mu.Lock()
	m.active = false
	m.mu.Unlock()
	m.changed()
	if err != nil {
		return fmt.Errorf("download local model: %w", err)
	}
	m.log.Info("local model installed", "took", time.Since(started).Round(time.Second))
	return nil
}

func (m *Manager) install(ctx context.Context) error {
	for _, dir := range []string{m.ModelDir(), m.RuntimeDir()} {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return fmt.Errorf("create folder: %w", err)
		}
	}
	// The small runtime comes first, so problems with it show up early.
	if !m.runtimeReady() {
		if err := m.installArchive(ctx, m.files.runtime, m.RuntimeDir(), func(int64) {}); err != nil {
			return fmt.Errorf("runtime: %w", err)
		}
	}
	if m.modelReady() {
		return nil
	}
	err := m.installModel(ctx)
	if err == nil || ctx.Err() != nil || !errors.Is(err, ErrConnection) && !errors.Is(err, ErrDamaged) {
		return err
	}
	m.log.Warn("model source failed, trying the other one", "error", err)
	fallback := m.files.modelFallback
	if err2 := m.installArchive(ctx, fallback, m.ModelDir(), func(n int64) {
		// The archive is smaller than the files in it.
		m.progress(m.files.runtime.size + int64(float64(n)/float64(fallback.size)*float64(m.modelSize())))
	}); err2 != nil {
		return errors.Join(err, err2)
	}
	return nil
}

func (m *Manager) modelSize() int64 {
	var n int64
	for _, f := range m.files.model {
		n += f.size
	}
	return n
}

func (m *Manager) installModel(ctx context.Context) error {
	before := m.files.runtime.size
	for _, f := range m.files.model {
		path := filepath.Join(m.ModelDir(), f.name)
		if sizeOf(path) != f.size {
			if err := m.fetcher.fetch(ctx, f.download, path, func(n int64) { m.progress(before + n) }); err != nil {
				return fmt.Errorf("%s: %w", f.name, err)
			}
		}
		before += f.size
		m.progress(before)
	}
	return nil
}

func (m *Manager) installArchive(ctx context.Context, a archive, dir string, onBytes func(int64)) error {
	path := filepath.Join(dir, "download.tar.bz2")
	if err := m.fetcher.fetch(ctx, a.download, path, onBytes); err != nil {
		return err
	}
	return errors.Join(extract(ctx, path, dir, a.files), os.Remove(path))
}

func (m *Manager) progress(done int64) {
	m.mu.Lock()
	m.done = done
	now := time.Now()
	tell := now.Sub(m.told) >= 100*time.Millisecond
	if tell {
		m.told = now
	}
	m.mu.Unlock()
	if tell {
		m.changed()
	}
}

func (m *Manager) changed() {
	if m.opts.OnChange != nil {
		m.opts.OnChange(m.Status())
	}
}

// Remove deletes all files. The model must not be loaded, and no download may
// be running.
func (m *Manager) Remove() error {
	m.mu.Lock()
	active := m.active
	m.mu.Unlock()
	if active {
		return errors.New("remove local model: a download is running")
	}
	err := errors.Join(os.RemoveAll(m.ModelDir()), os.RemoveAll(m.RuntimeDir()))
	m.changed()
	if err != nil {
		return fmt.Errorf("remove local model: %w", err)
	}
	return nil
}
