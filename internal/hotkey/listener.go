package hotkey

import (
	"context"
	"errors"
	"log/slog"
	"sync"
)

// ErrUnsupported is returned where global shortcuts aren't implemented.
var ErrUnsupported = errors.New("global shortcuts aren't supported on this system")

// ErrCaptureCanceled is returned by Capture when the user pressed Esc.
var ErrCaptureCanceled = errors.New("shortcut capture canceled")

// Options configures a Listener.
type Options struct {
	Bindings Bindings
	// OnEvent is called for every event, one at a time. It must return
	// immediately: Windows drops hooks that are slow.
	OnEvent func(Event)
	// AskLater keeps Run from asking the desktop for shortcuts before
	// AskDesktop is called. It only matters where the desktop manages them.
	AskLater bool
	// Logger is optional. Nil discards logs.
	Logger *slog.Logger
}

// Listener watches the keyboard, and the mouse if needed, for shortcuts.
// Create it with New and start it with Run.
type Listener struct {
	onEvent func(Event)
	log     *slog.Logger

	mu      sync.Mutex // guards matcher
	matcher *matcher

	// wake makes a running listener look again at what it has to watch.
	wake func()

	desktop *desktopState
}

// New returns a Listener for the given shortcuts.
func New(opts Options) (*Listener, error) {
	if opts.OnEvent == nil {
		return nil, errors.New("new hotkey listener: OnEvent is required")
	}
	log := opts.Logger
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	return &Listener{
		onEvent: opts.OnEvent, log: log, matcher: newMatcher(opts.Bindings), wake: func() {}, desktop: newDesktopState(opts.AskLater),
	}, nil
}

// SetBindings replaces the shortcuts.
func (l *Listener) SetBindings(b Bindings) {
	l.mu.Lock()
	l.matcher.bindings = b
	wake := l.wake
	l.mu.Unlock()
	wake()
}

// SetSessionActive says whether a dictation is in progress. Esc is only
// intercepted while one is.
func (l *Listener) SetSessionActive(active bool) {
	l.mu.Lock()
	l.matcher.sessionActive = active
	wake := l.wake
	l.mu.Unlock()
	wake()
}

// Capture waits for the user to press a shortcut and returns it. Keys pressed
// meanwhile don't reach other apps and don't trigger shortcuts. held, if not
// nil, is told the modifiers held each time they change, so they can be shown
// as they're pressed; it must return quickly.
func (l *Listener) Capture(ctx context.Context, held func(Modifiers)) (Shortcut, error) {
	type outcome struct {
		s  Shortcut
		ok bool
	}
	got := make(chan outcome, 1)
	l.mu.Lock()
	l.matcher.startCapture(func(s Shortcut, ok bool) { got <- outcome{s, ok} }, held)
	wake := l.wake
	l.mu.Unlock()
	wake()
	defer wake()

	select {
	case o := <-got:
		if !o.ok {
			return Shortcut{}, ErrCaptureCanceled
		}
		return o.s, o.s.Validate()
	case <-ctx.Done():
		l.mu.Lock()
		l.matcher.stopCapture()
		l.mu.Unlock()
		return Shortcut{}, ctx.Err()
	}
}
