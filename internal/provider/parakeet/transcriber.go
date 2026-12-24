package parakeet

import (
	"context"
	"errors"
	"log/slog"
	"os/exec"
	"strings"
	"sync"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/provider"
)

// Model is the name of the model in history and the price table.
const Model = "parakeet-tdt-0.6b-v2"

const (
	// idleUnload is how long the model stays loaded after its last use.
	idleUnload = 5 * time.Minute
	// callLimit ends a helper that hangs. Loading from a slow disk and
	// transcribing a piece on a slow computer stay well below it.
	callLimit = 2 * time.Minute
)

// errClosed is returned after Close.
var errClosed = errors.New("transcriber is closed")

// Options configures a Transcriber.
type Options struct {
	// Command returns the command that starts the helper process, normally
	// WorkerCommand.
	Command func() (*exec.Cmd, error)
	Clock   clock.Clock
	// Recorded returns a copy of the running recording from an offset on, and
	// false if nothing is being recorded. With it, Prepare transcribes
	// finished parts while the user is still speaking. Optional.
	Recorded func(from int) ([]int16, bool)
	// Logger is optional.
	Logger *slog.Logger
}

// Transcriber implements session.Transcriber and session.Drafter. It starts
// the helper when it's needed and ends it after five minutes without use.
// Create one with New and call Close when done.
type Transcriber struct {
	opts Options
	log  *slog.Logger
	jobs sync.WaitGroup
	// busy holds a token while a job uses the helper.
	busy chan struct{}

	mu     sync.Mutex
	proc   *process // nil if not running
	idle   clock.Timer
	closed bool
	ahead  parts
	pace   float64 // nanoseconds the last piece took per sample
}

// New returns a Transcriber. It doesn't start anything yet.
func New(opts Options) (*Transcriber, error) {
	if opts.Command == nil || opts.Clock == nil {
		return nil, errors.New("new parakeet transcriber: command and clock are required")
	}
	log := opts.Logger
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	return &Transcriber{opts: opts, log: log, busy: make(chan struct{}, 1)}, nil
}

// Prepare loads the model, so it's ready when the recording ends, and works
// ahead until then.
func (t *Transcriber) Prepare(ctx context.Context) { t.PrepareDrafts(ctx, nil) }

// PrepareDrafts is Prepare, and calls onDraft in pauses with the text so far. If
// the recording ends there, Transcribe returns the same text.
func (t *Transcriber) PrepareDrafts(ctx context.Context, onDraft func(text string)) {
	err := t.job(ctx, func() error {
		_, err := t.helper()
		return err
	})
	if err != nil && ctx.Err() == nil {
		// Transcribe tries again and reports the error if it persists.
		t.log.Warn("prepare local model", "error", err)
	}
	if err == nil && t.opts.Recorded != nil {
		t.workAhead(ctx, onDraft)
	}
}

// Transcribe turns a 16 kHz recording into text. Canceling ctx returns at
// once; the piece being transcribed is finished in the background and dropped.
func (t *Transcriber) Transcribe(ctx context.Context, clip audio.Clip, _ provider.TranscribeOptions) (provider.Transcript, error) {
	if clip.SampleRate != sampleRate {
		return provider.Transcript{}, errors.New("transcribe locally: want 16 kHz audio")
	}
	var texts []string
	err := t.job(ctx, func() error {
		done, rest := t.takeParts(clip.Samples)
		texts = done
		for _, piece := range split(rest) {
			if err := ctx.Err(); err != nil {
				return err
			}
			text, err := t.transcribeLoud(piece)
			if err != nil {
				return err
			}
			texts = append(texts, text)
		}
		return nil
	})
	if err != nil {
		// texts may still be in use by the job if ctx was canceled.
		return provider.Transcript{}, err
	}
	return provider.Transcript{Text: join(texts), Model: Model}, nil
}

// transcribeLoud returns "" for silent pieces, for which the model tends to
// invent words.
func (t *Transcriber) transcribeLoud(piece []int16) (string, error) {
	if (audio.Clip{Samples: piece, SampleRate: sampleRate}).IsSilent() {
		return "", nil
	}
	text, err := t.transcribePiece(piece)
	return strings.TrimSpace(text), err
}

// transcribePiece tries a second time with a new helper if the first failed.
func (t *Transcriber) transcribePiece(piece []int16) (string, error) {
	var text string
	var err error
	for attempt := range 2 {
		var p *process
		if p, err = t.helper(); err != nil {
			return "", err
		}
		started := t.opts.Clock.Now()
		if text, err = withLimit(t, p, func() (string, error) { return p.transcribe(piece) }); err == nil {
			t.mu.Lock()
			t.pace = float64(t.opts.Clock.Now().Sub(started)) / float64(max(len(piece), 1))
			t.mu.Unlock()
			return text, nil
		}
		t.log.Warn("local transcription failed", "attempt", attempt+1, "error", err)
		t.stop("it failed")
	}
	return "", err
}

// helper returns the running helper, starting it if needed. Only jobs call it.
func (t *Transcriber) helper() (*process, error) {
	t.mu.Lock()
	p, closed := t.proc, t.closed
	t.mu.Unlock()
	if closed {
		return nil, errClosed
	}
	if p != nil {
		return p, nil
	}
	cmd, err := t.opts.Command()
	if err != nil {
		return nil, err
	}
	started := t.opts.Clock.Now()
	if p, err = startProcess(cmd); err != nil {
		return nil, err
	}
	t.mu.Lock()
	t.proc = p
	closed = t.closed
	t.mu.Unlock()
	if closed { // Close came in between and didn't see p
		t.stop("the app is closing")
		return nil, errClosed
	}
	if _, err := withLimit(t, p, func() (struct{}, error) { return struct{}{}, p.ready() }); err != nil {
		t.stop("it didn't start")
		return nil, err
	}
	t.log.Info("local model loaded", "took", t.opts.Clock.Now().Sub(started).Round(time.Millisecond))
	return p, nil
}

// withLimit runs a call to the helper and ends the helper if it takes too long.
func withLimit[T any](t *Transcriber, p *process, call func() (T, error)) (T, error) {
	timer := t.opts.Clock.AfterFunc(callLimit, p.kill)
	defer timer.Stop()
	return call()
}

// job runs f in the background, one at a time, and waits for it or ctx.
func (t *Transcriber) job(ctx context.Context, f func() error) error {
	t.mu.Lock()
	if t.closed {
		t.mu.Unlock()
		return errClosed
	}
	t.jobs.Add(1)
	t.mu.Unlock()

	done := make(chan error, 1)
	go func() {
		defer t.jobs.Done()
		select {
		case t.busy <- struct{}{}:
		case <-ctx.Done():
			done <- ctx.Err()
			return
		}
		t.stopIdleTimer()
		err := f()
		t.startIdleTimer()
		<-t.busy
		done <- err
	}()
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (t *Transcriber) stopIdleTimer() {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.idle != nil {
		t.idle.Stop()
		t.idle = nil
	}
}

func (t *Transcriber) startIdleTimer() {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.proc == nil || t.closed {
		return
	}
	t.idle = t.opts.Clock.AfterFunc(idleUnload, func() {
		select {
		case t.busy <- struct{}{}:
			t.stop("it's idle")
			<-t.busy
		default: // in use again; that job starts a new timer
		}
	})
}

// stop ends the helper, if it's running.
func (t *Transcriber) stop(reason string) {
	t.mu.Lock()
	p := t.proc
	t.proc = nil
	t.mu.Unlock()
	if p != nil {
		p.kill()
		t.log.Info("local model unloaded", "reason", reason)
	}
}

// Unload frees the model's memory and files, such as before they're deleted.
// It waits for a running transcription.
func (t *Transcriber) Unload(ctx context.Context) error {
	return t.job(ctx, func() error {
		t.stop("it was asked to")
		return nil
	})
}

// Close ends the helper and waits for everything to finish.
func (t *Transcriber) Close() {
	t.mu.Lock()
	t.closed = true
	t.mu.Unlock()
	t.stopIdleTimer()
	t.stop("the app is closing")
	t.jobs.Wait()
}
