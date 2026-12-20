package overlay

import (
	"errors"
	"log/slog"
	"sync"
)

// ErrUnsupported is returned where the floating bar isn't implemented.
var ErrUnsupported = errors.New("the floating bar isn't supported on this system")

// Options configures a Bar.
type Options struct {
	// Level returns the microphone level from 0 to 1. It's called about 20
	// times a second while listening.
	Level func() float32
	// OnAction is called when the user clicks a button, on the bar's thread.
	// It must return quickly.
	OnAction func(Action)
	// AlwaysShow keeps a small pill visible while idle.
	AlwaysShow bool
	// Logger is optional. Nil discards logs.
	Logger *slog.Logger
}

// Bar is the floating bar. Create it with New and start it with Run.
type Bar struct {
	opts Options
	log  *slog.Logger

	mu         sync.Mutex // guards the fields below
	requested  *View      // not yet picked up by the window
	alwaysShow bool
	wake       func() // tells the window to look at the fields above, nil while not running
}

// New returns a hidden Bar.
func New(opts Options) (*Bar, error) {
	if opts.Level == nil || opts.OnAction == nil {
		return nil, errors.New("new floating bar: Level and OnAction are required")
	}
	log := opts.Logger
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	return &Bar{opts: opts, log: log, alwaysShow: opts.AlwaysShow}, nil
}

// Show changes what the bar shows. It returns immediately and can be called
// from any goroutine, also before Run.
func (b *Bar) Show(v View) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.requested = &v
	b.wakeLocked()
}

// SetAlwaysShow switches the idle pill on or off.
func (b *Bar) SetAlwaysShow(on bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.alwaysShow = on
	b.wakeLocked()
}

func (b *Bar) wakeLocked() {
	if b.wake != nil {
		b.wake()
	}
}
