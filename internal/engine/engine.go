package engine

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/appicon"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/database"
	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/overlay"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/textrules"
	"github.com/sahaniindrajit/voocl/internal/usage"
)

const (
	databaseFile = "voocl.db"
	settingsFile = "settings.json"
	// expireEvery is how often old history is deleted.
	expireEvery = time.Hour
)

// EventKind says what changed.
type EventKind string

// Events for the UI.
const (
	EventSession  EventKind = "session:state"
	EventHistory  EventKind = "history:changed"
	EventSettings EventKind = "settings:changed"
	EventModel    EventKind = "model:download"
	// EventShortcutHeld says which modifiers are held while a shortcut is
	// being captured, so they can light up as they're pressed.
	EventShortcutHeld EventKind = "shortcut:held"
)

// Event tells the UI that something changed.
type Event struct {
	Kind EventKind
	// State is set for EventSession.
	State session.State
	// Model is set for EventModel.
	Model localmodel.Status
	// Held is set for EventShortcutHeld, such as "Ctrl+Alt".
	Held string
}

// Options configures an Engine.
type Options struct {
	// ConfigDir holds the settings and the database.
	ConfigDir string
	// IconDir holds copies of the icons of apps.
	IconDir string
	// ModelDir holds the files for local transcription.
	ModelDir string
	// OnEvent is called for changes, from any goroutine. It must return
	// quickly and must not call the Engine. Optional.
	OnEvent func(Event)
	// Logger is optional.
	Logger *slog.Logger
	// OpenAIURL and AnthropicURL replace the providers' addresses in tests.
	OpenAIURL, AnthropicURL string
}

// Engine is the running app without its windows. Create it with New, then
// call Run.
type Engine struct {
	opts    Options
	log     *slog.Logger
	clock   clock.Clock
	http    *http.Client
	db      *sql.DB
	store   *settings.Store
	rules   *textrules.Store
	history *history.Store
	usage   *usage.Store
	icons   *appicon.Store
	parts   parts
	session *session.Session
	jobs    sync.WaitGroup

	current  atomic.Pointer[settings.Settings]
	compiled atomic.Pointer[rules]
	// app is the one that the last dictation started in.
	app atomic.Pointer[activeapp.App]
	// deleted has the *history.Entry that RestoreEntry can bring back, by ID.
	deleted sync.Map
	// previous is the session's state before the current one. Only onUpdate
	// uses it.
	previous session.State
	// fellBack is set when the chosen microphone was missing.
	fellBack atomic.Bool
	// keyringErr is why the keyring couldn't be opened the last time, or nil.
	keyringErr atomic.Pointer[error]

	mu             sync.Mutex // guards the fields below and saving settings
	cancelDownload context.CancelFunc
	closing        bool
	micTest        recorder // nil while no microphone test is running
}

// New opens the settings and the database and prepares everything. Call Close
// if Run isn't called.
func New(ctx context.Context, opts Options) (*Engine, error) {
	return create(ctx, opts, clock.Real(), func(e *Engine) (parts, error) {
		return systemParts(ctx, e, opts.ModelDir, e.clock, e.log)
	})
}

func create(ctx context.Context, opts Options, c clock.Clock, newParts func(*Engine) (parts, error)) (e *Engine, err error) {
	if opts.ConfigDir == "" || opts.IconDir == "" || opts.ModelDir == "" {
		return nil, errors.New("new engine: folders are required")
	}
	e = &Engine{opts: opts, log: opts.Logger, clock: c, http: provider.NewHTTPClient()}
	if e.log == nil {
		e.log = slog.New(slog.DiscardHandler)
	}
	if e.store, err = settings.New(settings.Options{Path: filepath.Join(opts.ConfigDir, settingsFile)}); err != nil {
		return nil, err
	}
	st, err := e.store.Load(ctx)
	if err != nil {
		// Load returns defaults then. The broken file is replaced on the next save.
		e.log.Error("using default settings", "error", err)
	}
	e.current.Store(&st)
	if e.db, err = database.Open(ctx, filepath.Join(opts.ConfigDir, databaseFile)); err != nil {
		return nil, err
	}
	e.rules, e.history, e.usage = textrules.NewStore(e.db), history.NewStore(e.db, c), usage.NewStore(e.db, c)
	e.icons = appicon.NewStore(opts.IconDir, c)
	defer func() {
		if err != nil {
			err = errors.Join(err, e.Close(ctx))
			e = nil
		}
	}()
	if err := e.loadRules(ctx); err != nil {
		return e, err
	}
	if e.parts, err = newParts(e); err != nil {
		return e, err
	}
	e.applySettings(st)
	last, err := e.lastText(ctx)
	if err != nil {
		return e, err
	}
	e.session, err = session.New(session.Options{
		Recorder: e.parts.recorder, Paster: e.parts.paster, Setup: e.setup, Clock: c, Logger: e.log,
		LastText: last, OnUpdate: e.onUpdate, OnResult: e.onResult,
	})
	return e, err
}

// Run makes everything work until ctx is canceled, then closes the Engine.
func (e *Engine) Run(ctx context.Context) error {
	running, stop := context.WithCancel(ctx)
	var wg sync.WaitGroup
	wg.Go(func() {
		if err := e.parts.hotkeys.Run(running); err != nil && !errors.Is(err, hotkey.ErrUnsupported) {
			e.log.Error("shortcuts stopped", "error", err)
			e.parts.bar.Show(overlay.View{Phase: overlay.Notice, Message: msgNoShortcuts, Problem: true})
		}
	})
	wg.Go(func() {
		if err := e.parts.bar.Run(running); err != nil && !errors.Is(err, overlay.ErrUnsupported) {
			e.log.Error("floating bar stopped", "error", err)
		}
	})
	wg.Go(func() { e.checkDesktop(running) })
	wg.Go(func() { e.expireHistory(running) })
	wg.Go(func() { e.parts.speakers.Run(running) })
	e.continueDownload(running)
	err := e.session.Run(running)
	stop()
	wg.Wait()
	return errors.Join(err, e.Close(ctx))
}

// Close releases everything, also if ctx is canceled already. Run does this by
// itself.
func (e *Engine) Close(ctx context.Context) error {
	e.mu.Lock()
	closing := e.closing
	e.closing = true
	cancel := e.cancelDownload
	e.mu.Unlock()
	if closing {
		return nil
	}
	if cancel != nil {
		cancel()
	}
	e.StopMicrophoneTest()
	if e.parts.speech != nil {
		e.parts.speech.Close()
	}
	e.jobs.Wait()
	if e.parts.paster != nil {
		e.parts.paster.Close(context.WithoutCancel(ctx))
	}
	if e.parts.recorder != nil {
		e.parts.recorder.Close()
	}
	if err := e.db.Close(); err != nil {
		return fmt.Errorf("close database: %w", err)
	}
	return nil
}

func (e *Engine) emit(ev Event) {
	if e.opts.OnEvent != nil {
		e.opts.OnEvent(ev)
	}
}

// expireHistory deletes old entries, and the icons that belong to none, right
// away and then regularly.
func (e *Engine) expireHistory(ctx context.Context) {
	ticker := time.NewTicker(expireEvery)
	defer ticker.Stop()
	for {
		removed, err := e.history.Expire(ctx, e.Settings().HistoryRetentionDays)
		if err != nil && ctx.Err() == nil {
			e.log.Error("delete old history", "error", err)
		}
		if removed > 0 {
			e.log.Info("deleted old history", "entries", removed)
			e.emit(Event{Kind: EventHistory})
		}
		e.removeOldIcons(ctx)
		select {
		case <-ticker.C:
		case <-ctx.Done():
			return
		}
	}
}
