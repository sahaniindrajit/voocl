package session

import (
	"context"
	"sync"

	"github.com/sahaniindrajit/voocl/internal/cleanup"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// aheadCleaner cleans up drafts: what was said until a pause. If the recording
// ends in that pause, the result is ready early. Otherwise it's dropped.
type aheadCleaner struct {
	clean func(ctx context.Context, text string) (cleanup.Result, error)

	mu      sync.Mutex
	stopped bool
	current *aheadCall
	unused  cleanup.Result // tokens of finished calls that weren't needed
}

// aheadCall is the cleanup of one draft.
type aheadCall struct {
	text   string
	cancel context.CancelFunc
	done   chan struct{} // closed when res and err are set
	res    cleanup.Result
	err    error
}

// failed reports whether the call has ended with an error.
func (c *aheadCall) failed() bool {
	select {
	case <-c.done:
		return c.err != nil
	default:
		return false
	}
}

// stop cancels the current call and starts no more.
func (a *aheadCleaner) stop() {
	a.mu.Lock()
	defer a.mu.Unlock()
	a.stopped = true
	a.drop()
}

// draft starts cleaning up text with start, which runs a function in a
// goroutine. It drops the draft before.
func (a *aheadCleaner) draft(ctx context.Context, text string, start func(func())) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if text == "" || a.stopped || (a.current != nil && a.current.text == text) {
		return
	}
	a.drop()
	ctx, cancel := context.WithCancel(ctx)
	call := &aheadCall{text: text, cancel: cancel, done: make(chan struct{})}
	a.current = call
	start(func() {
		defer cancel()
		defer close(call.done)
		call.res, call.err = a.clean(ctx, text)
	})
}

// drop gives up the current call. a.mu is held.
func (a *aheadCleaner) drop() {
	c := a.current
	a.current = nil
	if c == nil {
		return
	}
	c.cancel()
	select {
	case <-c.done:
		a.unused.InputTokens += c.res.InputTokens
		a.unused.OutputTokens += c.res.OutputTokens
	default:
	}
}

// result returns text cleaned up: from the draft if it's the same text, or else
// with a new call, also if the draft failed while the user was still speaking. The tokens include those of drafts that weren't needed.
func (a *aheadCleaner) result(ctx context.Context, text string) (cleanup.Result, error) {
	a.mu.Lock()
	call := a.current
	if call != nil && (call.text != text || call.failed()) {
		a.drop()
		call = nil
	}
	unused := a.unused
	a.mu.Unlock()

	var res cleanup.Result
	var err error
	if call == nil {
		res, err = a.clean(ctx, text)
	} else {
		select {
		case <-call.done:
			res, err = call.res, call.err
		case <-ctx.Done():
			return cleanup.Result{}, ctx.Err()
		}
	}
	res.InputTokens += unused.InputTokens
	res.OutputTokens += unused.OutputTokens
	return res, err
}

// newAhead returns what cleans up the current dictation, or nil if it isn't
// cleaned up.
func (s *Session) newAhead() *aheadCleaner {
	setup := s.setup
	if setup.Style == settings.StyleRaw || s.editing {
		return nil
	}
	opts := cleanup.Options{
		Style: setup.Style, Dictionary: setup.Dictionary, Programming: setup.Programming, TranslateTo: setup.TranslateTo,
	}
	return &aheadCleaner{clean: func(ctx context.Context, text string) (cleanup.Result, error) {
		return setup.Cleaner.Clean(ctx, text, opts)
	}}
}

// endAhead stops cleaning up drafts.
func (s *Session) endAhead() {
	if s.ahead != nil {
		s.ahead.stop()
		s.ahead = nil
	}
}
