package session

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/cleanup"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// draftingTranscriber passes on drafts while recording, as the test says.
type draftingTranscriber struct {
	fakeTranscriber
	drafts chan string
	taken  chan struct{}
}

func (d *draftingTranscriber) PrepareDrafts(ctx context.Context, onDraft func(string)) {
	for {
		select {
		case text := <-d.drafts:
			onDraft(text)
			d.taken <- struct{}{}
		case <-ctx.Done():
			return
		}
	}
}

func TestCleansUpDrafts(t *testing.T) {
	tests := []struct {
		name   string
		style  settings.Style
		drafts []string
		enter  bool
		text   string // the final transcript
		// cleaned are the texts the cleaner got.
		cleaned []string
	}{
		{"no draft", settings.StyleClean, nil, false, "hello", []string{"hello"}},
		{"the end", settings.StyleClean, []string{"hello "}, false, "hello", []string{"hello"}},
		{"said more", settings.StyleClean, []string{"hello"}, false, "hello there", []string{"hello", "hello there"}},
		{"second draft", settings.StyleClean, []string{"hello", "hello there"}, false, "hello there", []string{"hello", "hello there"}},
		{"the same draft twice", settings.StyleClean, []string{"hello", "hello"}, false, "hello", []string{"hello"}},
		{"press enter", settings.StyleClean, []string{"hello press enter"}, true, "hello, press enter", []string{"hello"}},
		{"nothing said", settings.StyleClean, []string{" "}, false, "hello", []string{"hello"}},
		{"raw", settings.StyleRaw, []string{"hello"}, false, "hello", nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newHarness(t, tt.style)
			tr := &draftingTranscriber{drafts: make(chan string), taken: make(chan struct{})}
			tr.text = tt.text
			h.changeSetup(func(s *Setup) { s.Transcriber, s.PressEnter = tr, tt.enter }, nil)
			h.send(InputPushToTalkDown)
			h.expect(StateRecording, OutcomeNone)
			for i, d := range tt.drafts {
				tr.drafts <- d
				<-tr.taken
				if tt.cleaned != nil && d != " " {
					h.waitCleaned(min(i+1, len(slices.Compact(slices.Clone(tt.drafts)))))
				}
			}
			h.clock.Advance(time.Second)
			h.send(InputPushToTalkUp)
			h.expect(StateTranscribing, OutcomeNone)
			if tt.style != settings.StyleRaw {
				h.expect(StateCleaning, OutcomeNone)
			}
			h.expect(StatePasting, OutcomeNone)
			h.expect(StateIdle, OutcomePasted)
			h.cl.set(func(f *fakeCleaner) {
				if !slices.Equal(f.inputs, tt.cleaned) {
					t.Errorf("cleaned %q, want %q", f.inputs, tt.cleaned)
				}
			})
		})
	}
}

func TestCancelStopsDrafts(t *testing.T) {
	h := newHarness(t, settings.StyleClean)
	tr := &draftingTranscriber{drafts: make(chan string), taken: make(chan struct{})}
	h.changeSetup(func(s *Setup) { s.Transcriber = tr }, nil)
	g := newGate()
	h.cl.set(func(f *fakeCleaner) { f.gate = g })
	h.send(InputPushToTalkDown)
	h.expect(StateRecording, OutcomeNone)
	tr.drafts <- "hello"
	<-tr.taken
	g.waitEntered(t)
	h.send(InputCancel)
	h.expect(StateIdle, OutcomeCanceled)
	h.shutdown() // waits for the cleaner
	h.cl.set(func(f *fakeCleaner) {
		if !errors.Is(f.ctxErr, context.Canceled) {
			t.Errorf("the cleaner's context ended with %v, want canceled", f.ctxErr)
		}
	})
}

func TestAheadCountsUnusedTokens(t *testing.T) {
	a := &aheadCleaner{clean: func(_ context.Context, text string) (cleanup.Result, error) {
		return cleanup.Result{Text: text, InputTokens: 10, OutputTokens: 1}, nil
	}}
	defer a.stop()
	now := func(f func()) { f() }
	a.draft(t.Context(), "one", now)
	a.draft(t.Context(), "one two", now)
	got, err := a.result(t.Context(), "one two three")
	if want := (cleanup.Result{Text: "one two three", InputTokens: 30, OutputTokens: 3}); err != nil || got != want {
		t.Errorf("result() = %+v, %v, want %+v", got, err, want)
	}
}

// waitCleaned waits until the cleaner was called n times.
func (h *harness) waitCleaned(n int) {
	h.t.Helper()
	for deadline := time.Now().Add(waitTimeout); time.Now().Before(deadline); time.Sleep(time.Millisecond) {
		got := 0
		h.cl.set(func(f *fakeCleaner) { got = len(f.inputs) })
		if got >= n {
			return
		}
	}
	h.t.Fatalf("the cleaner wasn't called %d times", n)
}

func TestAheadTriesAgainAfterAFailedDraft(t *testing.T) {
	calls := 0
	a := &aheadCleaner{clean: func(_ context.Context, text string) (cleanup.Result, error) {
		calls++
		if calls == 1 {
			return cleanup.Result{}, errBoom
		}
		return cleanup.Result{Text: text}, nil
	}}
	defer a.stop()
	a.draft(t.Context(), "one", func(f func()) { f() })
	if got, err := a.result(t.Context(), "one"); err != nil || got.Text != "one" {
		t.Errorf("result() = %+v, %v, want a second try", got, err)
	}
}
