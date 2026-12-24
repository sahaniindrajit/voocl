package paste

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
)

// ErrUnsupported is returned where pasting isn't implemented.
var ErrUnsupported = errors.New("pasting isn't supported on this system")

const (
	// restoreDelay is how long the text stays on the clipboard after Ctrl+V.
	// Apps read the clipboard some time after the key press, and slow ones
	// would paste the old contents if it were restored too soon: on a busy
	// computer, 400 ms wasn't enough.
	restoreDelay = 2 * time.Second
	// releaseTimeout is how long to wait for the user to let go of shortcut
	// keys. A held Alt would turn Ctrl+V into Ctrl+Alt+V.
	releaseTimeout = time.Second
	releasePoll    = 10 * time.Millisecond
	// enterDelay gives the app time to insert the text before Enter.
	enterDelay = 150 * time.Millisecond
)

// Result reports how text reached the user.
type Result struct {
	// CopiedOnly is true when pasting wasn't possible and the text was left
	// on the clipboard instead.
	CopiedOnly bool
}

// snapshot is saved clipboard contents. Only the system that made it knows
// what's inside.
type snapshot any

// system is what Paster needs from the OS.
type system interface {
	// canPaste reports whether the focused window accepts Ctrl+V from us.
	// reason says why not, for the log.
	canPaste() (ok bool, reason string)
	// save returns the clipboard's contents.
	save(ctx context.Context) (snapshot, error)
	// setText replaces the clipboard's contents with text. Temporary text is
	// kept out of clipboard history and cloud sync.
	setText(ctx context.Context, text string, temporary bool) error
	// text returns the text on the clipboard, or "" if there's none.
	text(ctx context.Context) (string, error)
	// restore puts saved contents back.
	restore(ctx context.Context, s snapshot) error
	// sequence changes whenever anyone changes the clipboard.
	sequence() uint32
	// modifiersHeld reports whether Ctrl, Alt, Shift or Win is held.
	modifiersHeld() bool
	// releaseModifiers releases held modifiers on the user's behalf.
	releaseModifiers() error
	// sendPaste presses Ctrl+V.
	sendPaste() error
	// sendCopy makes the focused app copy its selection.
	sendCopy() error
	// sendEnter presses Enter.
	sendEnter() error
	// focusLastApp asks to switch to the topmost window of another app.
	focusLastApp() bool
	// close ends the connection to the system, if there is one.
	close(ctx context.Context)
}

// Options configures a Paster.
type Options struct {
	Clock clock.Clock
	// Dir is for the user's permission to paste, where that's needed.
	Dir string
	// KeysHeld reports whether keys of a shortcut may still be down. It's used
	// where Voocl can't see the keys. Optional.
	KeysHeld func() bool
	// Logger is optional. Nil discards logs.
	Logger *slog.Logger
}

// Paster pastes and copies text. It's safe for concurrent use.
type Paster struct {
	sys   system
	clock clock.Clock
	log   *slog.Logger
	sleep func(context.Context, time.Duration) error

	mu      sync.Mutex
	pending *pendingRestore
}

// pendingRestore is the user's clipboard, waiting to be put back.
type pendingRestore struct {
	saved snapshot
	seq   uint32 // clipboard sequence right after our text was set
	timer clock.Timer
}

// New returns a Paster for this system. ctx is for connecting to it.
func New(ctx context.Context, opts Options) (*Paster, error) {
	if opts.Clock == nil {
		return nil, errors.New("new paster: clock is required")
	}
	if opts.Logger == nil {
		opts.Logger = slog.New(slog.DiscardHandler)
	}
	sys, err := newSystem(ctx, opts)
	if err != nil {
		return nil, fmt.Errorf("new paster: %w", err)
	}
	return &Paster{sys: sys, clock: opts.Clock, log: opts.Logger, sleep: sleep}, nil
}

// Paste pastes text into the focused app and restores the clipboard shortly
// after. If the app can't be pasted into, the text is left on the clipboard.
func (p *Paster) Paste(ctx context.Context, text string) (Result, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if ok, reason := p.sys.canPaste(); !ok {
		p.log.Info("can't paste, copying instead", "reason", reason)
		return p.copyInstead(ctx, text)
	}
	saved, hasSaved := p.saveClipboard(ctx)
	if err := p.sys.setText(ctx, text, true); err != nil {
		return Result{}, fmt.Errorf("put text on the clipboard: %w", err)
	}
	seq := p.sys.sequence()
	if err := p.waitForRelease(ctx); err != nil {
		p.log.Info("can't release held keys, copying instead", "err", err)
		return p.copyInstead(ctx, text)
	}
	if err := p.sys.sendPaste(); err != nil {
		p.log.Info("can't send Ctrl+V, copying instead", "err", err)
		return p.copyInstead(ctx, text)
	}
	if hasSaved {
		p.scheduleRestore(ctx, saved, seq)
	}
	return Result{}, nil
}

// PressEnter presses Enter in the focused app, shortly after a paste.
func (p *Paster) PressEnter(ctx context.Context) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	if err := p.sleep(ctx, enterDelay); err != nil {
		return err
	}
	if ok, reason := p.sys.canPaste(); !ok {
		return fmt.Errorf("press Enter: %s", reason)
	}
	// A held Shift or Ctrl would mean something else to the app.
	if err := p.waitForRelease(ctx); err != nil {
		return fmt.Errorf("press Enter: %w", err)
	}
	if err := p.sys.sendEnter(); err != nil {
		return fmt.Errorf("press Enter: %w", err)
	}
	return nil
}

// Copy puts text on the clipboard.
func (p *Paster) Copy(ctx context.Context, text string) error {
	p.mu.Lock()
	defer p.mu.Unlock()
	_, err := p.copyInstead(ctx, text)
	return err
}

// Close puts the user's clipboard back right away if that's still pending. The
// Paster can't be used afterwards.
func (p *Paster) Close(ctx context.Context) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.pending != nil {
		p.pending.timer.Stop()
		p.restoreNow(ctx)
	}
	p.sys.close(ctx)
}

func (p *Paster) copyInstead(ctx context.Context, text string) (Result, error) {
	p.dropPending()
	if err := p.sys.setText(ctx, text, false); err != nil {
		return Result{}, fmt.Errorf("put text on the clipboard: %w", err)
	}
	return Result{CopiedOnly: true}, nil
}

// saveClipboard returns what to put back later. If our own text from the last
// paste is still on the clipboard, that's the contents saved back then.
func (p *Paster) saveClipboard(ctx context.Context) (saved snapshot, ok bool) {
	if pending := p.pending; pending != nil {
		p.dropPending()
		if p.sys.sequence() == pending.seq {
			return pending.saved, true
		}
	}
	saved, err := p.sys.save(ctx)
	if err != nil {
		p.log.Warn("save clipboard, it won't be restored", "err", err)
		return nil, false
	}
	return saved, true
}

func (p *Paster) dropPending() {
	if p.pending != nil {
		p.pending.timer.Stop()
		p.pending = nil
	}
}

// waitForRelease waits until no modifier key is held, then gives up waiting
// and releases them.
func (p *Paster) waitForRelease(ctx context.Context) error {
	for waited := time.Duration(0); p.sys.modifiersHeld(); waited += releasePoll {
		if waited >= releaseTimeout {
			return p.sys.releaseModifiers()
		}
		if err := p.sleep(ctx, releasePoll); err != nil {
			return err
		}
	}
	return nil
}

func (p *Paster) scheduleRestore(ctx context.Context, saved snapshot, seq uint32) {
	// The restore has to happen even if the dictation's context ends.
	ctx = context.WithoutCancel(ctx)
	r := &pendingRestore{saved: saved, seq: seq}
	p.pending = r
	r.timer = p.clock.AfterFunc(restoreDelay, func() {
		p.mu.Lock()
		defer p.mu.Unlock()
		if p.pending == r {
			p.restoreNow(ctx)
		}
	})
}

// restoreNow puts the saved clipboard back, unless something else was copied
// in the meantime. The caller must hold mu.
func (p *Paster) restoreNow(ctx context.Context) {
	r := p.pending
	p.pending = nil
	if p.sys.sequence() != r.seq {
		return
	}
	if err := p.sys.restore(ctx, r.saved); err != nil {
		p.log.Warn("restore clipboard", "err", err)
	}
}

func sleep(ctx context.Context, d time.Duration) error {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-t.C:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}
