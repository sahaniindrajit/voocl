package session

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"sync"
	"sync/atomic"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/cleanup"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/provider"
)

// inputBuffer is how many inputs can queue before Send drops one. Hotkey
// hooks must never block, so Send doesn't wait.
const inputBuffer = 64

// ErrAlreadyRunning is returned when Run is called more than once.
var ErrAlreadyRunning = errors.New("session already running")

// Options configures a Session.
type Options struct {
	Recorder Recorder
	Paster   Paster
	// Setup returns what the next dictation works with. It's called on the
	// session goroutine when a recording starts, so it must be fast. An error
	// (such as a missing API key) ends the dictation before recording.
	Setup func(ctx context.Context) (Setup, error)
	Clock clock.Clock
	// LastText is what Paste last and Copy last use before the first
	// dictation, normally the newest history entry.
	LastText string
	// Logger is optional. Nil discards logs.
	Logger *slog.Logger
	// OnUpdate is called on the session goroutine after every change. It
	// must return quickly and must not call back into the session.
	OnUpdate func(Update)
	// OnResult is called on the session goroutine after a dictation delivered
	// text, or failed to at the last step. The same rules apply.
	OnResult func(Result)
}

// Session runs the dictation state machine. Create it with New, start it
// with Run, and feed it inputs with Send.
type Session struct {
	opts    Options
	log     *slog.Logger
	events  chan any
	done    chan struct{}
	running atomic.Bool
	workers sync.WaitGroup

	// Owned by the Run goroutine.
	state         State
	handsFree     bool
	started       time.Time
	gen           uint64 // increments for every dictation; stale results are ignored
	capTimer      clock.Timer
	cancelWork    context.CancelFunc
	cleanupFailed bool
	enter         bool          // press Enter after pasting
	editing       bool          // the recording says how to edit the selected text
	setup         Setup         // of the current dictation
	ahead         *aheadCleaner // cleans it up, nil if that isn't needed
	stopped       time.Time     // when the current recording ended
	cleaning      time.Time     // when its cleanup started
	result        *Result       // of the current dictation, nil while pasting an old text
	kept          *recording    // last failed recording, for Retry
	lastText      string        // last transcript, for paste/copy last
}

// recording is what Retry needs to know about one.
type recording struct {
	clip    audio.Clip
	editing bool
}

// Internal events delivered to the Run goroutine.
type (
	capReached  struct{ gen uint64 }
	transcribed struct {
		gen  uint64
		clip audio.Clip
		res  provider.Transcript
		err  error
		// Only for an edit.
		selection string
		selectErr error
	}
	edited struct {
		gen  uint64
		clip audio.Clip
		res  cleanup.Result
		err  error
	}
	cleaned struct {
		gen uint64
		raw string
		res cleanup.Result
		err error
	}
	pasted struct {
		gen uint64
		res paste.Result
		err error
	}
	// pasteText asks to paste an older text again.
	pasteText struct{ text string }
	// setLast replaces the text of Paste last and Copy last.
	setLast struct{ text string }
	// flush closes done once every earlier event has been handled.
	flush struct{ done chan struct{} }
)

// New returns a Session in the Idle state.
func New(opts Options) (*Session, error) {
	switch {
	case opts.Recorder == nil:
		return nil, errors.New("new session: recorder is required")
	case opts.Paster == nil:
		return nil, errors.New("new session: paster is required")
	case opts.Clock == nil:
		return nil, errors.New("new session: clock is required")
	case opts.Setup == nil:
		return nil, errors.New("new session: setup is required")
	}
	log := opts.Logger
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	return &Session{
		opts:   opts,
		log:    log,
		events: make(chan any, inputBuffer),
		done:   make(chan struct{}),
		state:  StateIdle,

		lastText: opts.LastText,
	}, nil
}

// Send queues an input. It never blocks: if the queue is full or the session
// has stopped, the input is dropped and Send returns false.
func (s *Session) Send(in Input) bool { return s.queue(in) }

// PasteText queues pasting an older text, such as one from history. Like
// InputPasteLast, it's ignored unless the session is idle.
func (s *Session) PasteText(text string) bool { return s.queue(pasteText{text}) }

// SetLastText replaces what Paste last and Copy last use, after history was
// changed. Empty means there's nothing to paste.
func (s *Session) SetLastText(text string) bool { return s.queue(setLast{text}) }

func (s *Session) queue(ev any) bool {
	select {
	case <-s.done:
		return false
	default:
	}
	select {
	case s.events <- ev:
		return true
	default:
		s.log.Warn("session input dropped, queue full", "type", fmt.Sprintf("%T", ev))
		return false
	}
}

// Run handles inputs until ctx is canceled. It stops any recording, cancels
// work in progress, waits for workers to finish and drops the kept
// recording before returning.
func (s *Session) Run(ctx context.Context) error {
	if !s.running.CompareAndSwap(false, true) {
		return ErrAlreadyRunning
	}
	defer s.shutdown(ctx)
	for {
		select {
		case <-ctx.Done():
			return nil
		case ev := <-s.events:
			s.handle(ctx, ev)
		}
	}
}

func (s *Session) shutdown(ctx context.Context) {
	if s.state == StateRecording {
		s.stopCapTimer()
		// Run's context is already canceled; stopping the microphone still has to happen.
		if _, err := s.opts.Recorder.Stop(context.WithoutCancel(ctx)); err != nil {
			s.log.Warn("stop recording on shutdown", "err", err)
		}
	}
	s.endWork()
	s.endAhead()
	close(s.done)
	s.workers.Wait()
	s.kept = nil
	s.lastText = ""
}

func (s *Session) handle(ctx context.Context, ev any) {
	switch e := ev.(type) {
	case Input:
		s.handleInput(ctx, e)
	case capReached:
		if e.gen == s.gen && s.state == StateRecording {
			s.log.Info("recording cap reached", "handsFree", s.handsFree)
			s.finishRecording(ctx)
		}
	case transcribed:
		if e.gen == s.gen && s.state == StateTranscribing {
			s.onTranscribed(ctx, e)
		}
	case cleaned:
		if e.gen == s.gen && s.state == StateCleaning {
			s.onCleaned(ctx, e)
		}
	case edited:
		if e.gen == s.gen && s.state == StateCleaning {
			s.onEdited(ctx, e)
		}
	case pasted:
		if e.gen == s.gen && s.state == StatePasting {
			s.onPasted(e)
		}
	case pasteText:
		if s.state == StateIdle && e.text != "" {
			s.gen++
			s.paste(ctx, e.text)
		}
	case setLast:
		s.lastText = e.text
	case flush:
		close(e.done)
	}
}

func (s *Session) handleInput(ctx context.Context, in Input) {
	recording := s.state == StateRecording
	switch in {
	case InputPushToTalkDown:
		if s.state == StateIdle {
			s.startRecording(ctx, false)
		}
	case InputEditDown:
		if s.state == StateIdle {
			s.editing = true
			s.startRecording(ctx, false)
		}
	case InputPushToTalkUp, InputEditUp:
		if recording && !s.handsFree {
			s.finishRecording(ctx)
		}
	case InputLock:
		if recording && !s.handsFree {
			s.lock()
		}
	case InputHandsFree:
		switch {
		case s.state == StateIdle:
			s.startRecording(ctx, true)
		case recording && !s.handsFree:
			s.lock()
		case recording:
			s.finishRecording(ctx)
		}
	case InputStop:
		if recording {
			s.finishRecording(ctx)
		}
	case InputCancel:
		s.cancel(ctx)
	case InputRetry:
		if s.state == StateIdle && s.kept != nil {
			s.retry(ctx)
		}
	case InputDismissRetry:
		if s.state == StateIdle && s.kept != nil {
			s.kept = nil
			s.toIdle(Update{})
		}
	case InputPasteLast:
		if s.state == StateIdle && s.lastText != "" {
			s.gen++
			s.paste(ctx, s.lastText)
		}
	case InputCopyLast:
		if s.state == StateIdle && s.lastText != "" {
			s.copyLast(ctx)
		}
	default:
		s.log.Warn("unknown session input", "input", in)
	}
}

// startRecording publishes the Recording state before starting the
// microphone, so the floating bar appears as fast as possible.
func (s *Session) startRecording(ctx context.Context, handsFree bool) {
	s.gen++
	if err := s.loadSetup(ctx); err != nil {
		s.fail(err)
		return
	}
	s.state = StateRecording
	s.handsFree = handsFree
	s.started = s.opts.Clock.Now()
	s.publish(Update{})
	if err := s.opts.Recorder.Start(ctx); err != nil {
		s.fail(fmt.Errorf("start recording: %w", err))
		return
	}
	s.startCapTimer()
	s.ahead = s.newAhead()
	setup, ahead := s.setup, s.ahead
	s.workers.Go(func() {
		setup.prepare(ctx, func(text string) {
			if ahead != nil {
				ahead.draft(ctx, setup.toClean(text), s.workers.Go)
			}
		})
	})
}

// loadSetup asks for the settings of the next dictation.
func (s *Session) loadSetup(ctx context.Context) error {
	setup, err := s.opts.Setup(ctx)
	if err != nil {
		return fmt.Errorf("set up dictation: %w", err)
	}
	if err := setup.validate(); err != nil {
		return err
	}
	if s.editing && setup.Editor == nil {
		return ErrNoEditor
	}
	s.setup = setup
	return nil
}

// retry transcribes the kept recording again, with the current settings. The
// recording stays kept if those still don't work.
func (s *Session) retry(ctx context.Context) {
	s.gen++
	s.editing = s.kept.editing
	if err := s.loadSetup(ctx); err != nil {
		s.fail(err)
		return
	}
	clip := s.kept.clip
	s.kept = nil
	s.stopped = s.opts.Clock.Now()
	s.ahead = s.newAhead()
	s.transcribe(ctx, clip)
}

// keep holds on to the recording of the current dictation for Retry.
func (s *Session) keep(clip audio.Clip) { s.kept = &recording{clip: clip, editing: s.editing} }

// lock switches a push-to-talk recording to hands-free. The 5-minute cap
// counts from when the recording started.
func (s *Session) lock() {
	s.handsFree = true
	s.startCapTimer()
	s.publish(Update{})
}

func (s *Session) finishRecording(ctx context.Context) {
	s.stopped = s.opts.Clock.Now()
	held := s.stopped.Sub(s.started)
	pushToTalk := !s.handsFree
	s.stopCapTimer()
	clip, err := s.opts.Recorder.Stop(ctx)
	if err != nil {
		s.fail(fmt.Errorf("stop recording: %w", err))
		return
	}
	if (pushToTalk && held < MinRecording) || clip.Duration() < MinRecording || clip.IsSilent() {
		s.toIdle(Update{Outcome: OutcomeDiscarded})
		return
	}
	s.transcribe(ctx, clip)
}

// cancel discards the recording or dictation in progress. A paste in
// progress can't be canceled: it takes a moment and stopping it halfway
// could leave the user's clipboard unrestored.
func (s *Session) cancel(ctx context.Context) {
	switch s.state {
	case StateRecording:
		s.stopCapTimer()
		if _, err := s.opts.Recorder.Stop(ctx); err != nil {
			s.log.Warn("stop recording on cancel", "err", err)
		}
	case StateTranscribing, StateCleaning:
		s.endWork()
	default:
		return
	}
	s.toIdle(Update{Outcome: OutcomeCanceled})
}

func (s *Session) copyLast(ctx context.Context) {
	if err := s.opts.Paster.Copy(ctx, s.lastText); err != nil {
		s.fail(fmt.Errorf("copy last transcript: %w", err))
		return
	}
	s.toIdle(Update{Outcome: OutcomeCopied})
}

func (s *Session) startCapTimer() {
	s.stopCapTimer()
	limit := PushToTalkCap
	if s.handsFree {
		limit = HandsFreeCap
	}
	remaining := max(limit-s.opts.Clock.Now().Sub(s.started), 0)
	gen := s.gen
	s.capTimer = s.opts.Clock.AfterFunc(remaining, func() {
		s.deliver(capReached{gen: gen})
	})
}

func (s *Session) stopCapTimer() {
	if s.capTimer != nil {
		s.capTimer.Stop()
		s.capTimer = nil
	}
}

// deliver sends an event to the Run goroutine, or drops it if the session
// has stopped.
func (s *Session) deliver(ev any) {
	select {
	case s.events <- ev:
	case <-s.done:
	}
}

func (s *Session) fail(err error) {
	s.log.Warn("dictation failed", "state", s.state, "err", err)
	s.toIdle(Update{Outcome: OutcomeFailed, Err: err})
}

// toIdle returns to Idle and publishes u, filling in the retry and cleanup
// flags.
func (s *Session) toIdle(u Update) {
	s.stopCapTimer()
	s.endWork()
	s.endAhead()
	s.state = StateIdle
	s.handsFree = false
	s.started = time.Time{}
	s.result = nil
	s.setup = Setup{}
	u.CleanupFailed = s.cleanupFailed
	s.cleanupFailed, s.enter, s.editing = false, false, false
	s.publish(u)
}

// publish reports the current state, with u's outcome fields, to OnUpdate.
func (s *Session) publish(u Update) {
	u.State = s.state
	u.HandsFree = s.handsFree
	u.RecordingStarted = s.started
	u.CanRetry = s.kept != nil
	s.log.Debug("session update", "state", u.State, "outcome", u.Outcome)
	if s.opts.OnUpdate != nil {
		s.opts.OnUpdate(u)
	}
}
