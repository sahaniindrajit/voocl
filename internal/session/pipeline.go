package session

import (
	"context"
	"fmt"
	"strings"
	"sync"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// This file holds the processing steps after recording: transcribe, clean
// and paste. Each step runs in a worker goroutine and reports back with an
// event, so the Run goroutine stays free to handle Cancel.

func (s *Session) transcribe(ctx context.Context, clip audio.Clip) {
	s.state = StateTranscribing
	s.publish(Update{})
	s.result = &Result{App: s.setup.App, Mode: s.setup.Mode, Style: settings.StyleRaw, Audio: clip.Duration()}
	e, setup, editing := transcribed{gen: s.gen, clip: clip}, s.setup, s.editing
	s.work(ctx, func(ctx context.Context) {
		ctx, cancel := context.WithCancel(ctx)
		defer cancel()
		var selecting sync.WaitGroup
		if editing {
			selecting.Go(func() { e.selection, e.selectErr = s.readSelection(ctx, cancel) })
		}
		e.res, e.err = setup.Transcriber.Transcribe(ctx, clip, provider.TranscribeOptions{Dictionary: setup.Dictionary})
		selecting.Wait()
		s.deliver(e)
	})
}

func (s *Session) onTranscribed(ctx context.Context, e transcribed) {
	s.endWork()
	if e.selectErr != nil {
		s.keep(e.clip)
		s.fail(e.selectErr)
		return
	}
	if e.err != nil {
		s.keep(e.clip)
		s.fail(fmt.Errorf("transcribe: %w", e.err))
		return
	}
	s.kept = nil
	text := strings.TrimSpace(e.res.Text)
	if text == "" {
		s.toIdle(Update{Outcome: OutcomeDiscarded})
		return
	}
	s.result.Raw = text
	s.result.TranscribeModel = e.res.Model
	s.result.TranscribeTime = s.opts.Clock.Now().Sub(s.stopped)
	if s.editing {
		s.edit(ctx, e, text)
		return
	}
	if s.setup.PressEnter {
		_, s.enter = cutEnter(text)
		text = s.setup.toClean(text)
	}
	if text == "" {
		s.deliverText(ctx, "")
		return
	}
	if s.setup.Style == settings.StyleRaw {
		s.deliverText(ctx, text)
		return
	}
	s.clean(ctx, text)
}

func (s *Session) clean(ctx context.Context, raw string) {
	s.state = StateCleaning
	s.publish(Update{})
	gen, ahead := s.gen, s.ahead
	s.cleaning = s.opts.Clock.Now()
	s.work(ctx, func(ctx context.Context) {
		res, err := ahead.result(ctx, raw)
		s.deliver(cleaned{gen: gen, raw: raw, res: res, err: err})
	})
}

// onCleaned pastes the cleaned text. If cleanup failed, it pastes the raw
// transcript instead so the dictation isn't lost.
func (s *Session) onCleaned(ctx context.Context, e cleaned) {
	s.endWork()
	s.result.CleanupTime = s.opts.Clock.Now().Sub(s.cleaning)
	if e.err != nil {
		s.log.Warn("cleanup failed, pasting raw transcript", "err", e.err)
		s.cleanupFailed = true
		s.deliverText(ctx, e.raw)
		return
	}
	s.result.Style = s.setup.Style
	s.result.CleanupModel = e.res.Model
	s.result.InputTokens, s.result.OutputTokens = e.res.InputTokens, e.res.OutputTokens
	s.deliverText(ctx, strings.TrimSpace(e.res.Text))
}

// deliverText applies the user's text rules and pastes what's left.
func (s *Session) deliverText(ctx context.Context, text string) {
	if text != "" && s.setup.Rewrite != nil {
		text = s.setup.Rewrite(text)
	}
	if strings.TrimSpace(text) == "" {
		if s.enter {
			s.result = nil // nothing to keep
			s.paste(ctx, "")
			return
		}
		s.toIdle(Update{Outcome: OutcomeDiscarded})
		return
	}
	s.result.Final = text
	s.lastText = text
	s.paste(ctx, text)
}

// paste puts text into the focused app, and presses Enter if the user said so.
// Without text it only presses Enter.
func (s *Session) paste(ctx context.Context, text string) {
	s.state = StatePasting
	s.publish(Update{})
	gen, enter := s.gen, s.enter
	s.work(ctx, func(ctx context.Context) {
		var res paste.Result
		var err error
		if text != "" {
			res, err = s.opts.Paster.Paste(ctx, text)
		}
		if enter && err == nil && !res.CopiedOnly {
			if err := s.opts.Paster.PressEnter(ctx); err != nil {
				s.log.Warn("press Enter", "err", err) // the text has arrived
			}
		}
		s.deliver(pasted{gen: gen, res: res, err: err})
	})
}

func (s *Session) onPasted(e pasted) {
	s.endWork()
	if s.result != nil && s.opts.OnResult != nil {
		// Reported even when pasting failed, so the text ends up in history.
		s.result.Latency = s.opts.Clock.Now().Sub(s.stopped)
		s.opts.OnResult(*s.result)
	}
	switch {
	case e.err != nil:
		s.fail(fmt.Errorf("paste: %w", e.err))
	case e.res.CopiedOnly:
		s.toIdle(Update{Outcome: OutcomeCopied})
	default:
		s.toIdle(Update{Outcome: OutcomePasted})
	}
}

// work runs f in a worker goroutine with a context that endWork cancels.
func (s *Session) work(ctx context.Context, f func(ctx context.Context)) {
	workCtx, cancel := context.WithCancel(ctx)
	s.cancelWork = cancel
	s.workers.Go(func() { f(workCtx) })
}

// endWork cancels the current worker's context, if any.
func (s *Session) endWork() {
	if s.cancelWork != nil {
		s.cancelWork()
		s.cancelWork = nil
	}
}

// prepare lets the providers get ready while the user is still speaking.
// onDraft gets the text so far in pauses, if the transcriber can do that.
func (s Setup) prepare(ctx context.Context, onDraft func(text string)) {
	var wg sync.WaitGroup
	for _, v := range []any{s.Transcriber, s.Cleaner} {
		switch p := v.(type) {
		case Drafter:
			wg.Go(func() { p.PrepareDrafts(ctx, onDraft) })
		case Preparer:
			wg.Go(func() { p.Prepare(ctx) })
		}
	}
	wg.Wait()
}

// toClean returns the part of a transcript that's cleaned up: without a spoken
// "press enter" at the end.
func (s Setup) toClean(text string) string {
	text = strings.TrimSpace(text)
	if s.PressEnter {
		text, _ = cutEnter(text)
	}
	return text
}
