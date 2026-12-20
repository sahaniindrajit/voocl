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

// fakeEditor puts what it got into the result.
type fakeEditor struct{ err error }

func (f *fakeEditor) Edit(_ context.Context, text, instruction string, dictionary []string) (cleanup.Result, error) {
	out := instruction + ": " + text
	for _, word := range dictionary {
		out += " " + word
	}
	return cleanup.Result{Text: out, Model: "fake-edit", InputTokens: 7, OutputTokens: 3}, f.err
}

func newEditHarness(t *testing.T) (*harness, *fakeEditor) {
	t.Helper()
	h := newHarness(t, settings.StyleClean)
	editor := &fakeEditor{}
	h.tr.set(func(f *fakeTranscriber) { f.text = "Make it shorter. Press enter." })
	h.paster.set(func(f *fakePaster) { f.selected = "old text" })
	h.changeSetup(func(s *Setup) {
		s.Editor, s.Dictionary, s.PressEnter = editor, []string{"Voocl"}, true
		s.Rewrite = func(string) string { return "rules must not touch the user's text" }
	}, nil)
	return h, editor
}

// instruct records an instruction for the selected text.
func (h *harness) instruct() {
	h.t.Helper()
	h.send(InputEditDown)
	h.expect(StateRecording, OutcomeNone)
	h.clock.Advance(time.Second)
	h.send(InputEditUp)
	h.expect(StateTranscribing, OutcomeNone)
}

func TestEdit(t *testing.T) {
	h, _ := newEditHarness(t)
	h.instruct()
	h.expect(StateCleaning, OutcomeNone)
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	want := "Make it shorter. Press enter.: old text Voocl"
	if got := h.paster.pastedTexts(); !slices.Equal(got, []string{want}) {
		t.Errorf("pasted %q, want %q", got, want)
	}
	if h.paster.enters != 0 {
		t.Error("Enter was pressed after an edit")
	}
	r := h.result()
	if r.Final != want || r.Raw != "Make it shorter. Press enter." || r.Style != settings.StyleEdit || r.CleanupModel != "fake-edit" || r.InputTokens != 7 {
		t.Errorf("result = %+v", r)
	}

	// The next dictation is a normal one again.
	h.record(time.Second)
	h.expect(StateCleaning, OutcomeNone)
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	if r := h.result(); r.Style != settings.StyleClean {
		t.Errorf("style = %s after an edit, want clean", r.Style)
	}
}

func TestEditFailuresCanBeRetried(t *testing.T) {
	tests := []struct {
		name string
		fail func(h *harness, e *fakeEditor, err error)
		// edits is whether it gets as far as the model.
		edits bool
	}{
		{"nothing selected", func(h *harness, _ *fakeEditor, err error) {
			h.paster.set(func(f *fakePaster) { f.selectErr = err })
		}, false},
		{"transcription", func(h *harness, _ *fakeEditor, err error) {
			h.tr.set(func(f *fakeTranscriber) { f.err = err })
		}, false},
		{"model", func(_ *harness, e *fakeEditor, err error) { e.err = err }, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h, editor := newEditHarness(t)
			tt.fail(h, editor, errBoom)
			h.instruct()
			if tt.edits {
				h.expect(StateCleaning, OutcomeNone)
			}
			u := h.expect(StateIdle, OutcomeFailed)
			if !errors.Is(u.Err, errBoom) || !u.CanRetry {
				t.Fatalf("update = %+v, want the error and Retry", u)
			}
			if got := h.paster.pastedTexts(); len(got) != 0 {
				t.Errorf("pasted %q over the user's text", got)
			}
			tt.fail(h, editor, nil)
			h.send(InputRetry)
			h.expect(StateTranscribing, OutcomeNone)
			h.expect(StateCleaning, OutcomeNone)
			h.expect(StatePasting, OutcomeNone)
			h.expect(StateIdle, OutcomePasted)
			if r := h.result(); r.Style != settings.StyleEdit {
				t.Errorf("the retry was a %s dictation, want an edit", r.Style)
			}
		})
	}
}

func TestEditStopsTranscribingWithoutSelection(t *testing.T) {
	h, _ := newEditHarness(t)
	g := newGate()
	defer g.release()
	h.tr.set(func(f *fakeTranscriber) { f.gate = g })
	h.paster.set(func(f *fakePaster) { f.selectErr = errBoom })
	h.instruct()
	h.expect(StateIdle, OutcomeFailed)
	if h.tr.cancelErr() == nil {
		t.Error("the transcription wasn't canceled")
	}
}

func TestEditNeedsAnEditor(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.send(InputEditDown)
	if u := h.expect(StateIdle, OutcomeFailed); !errors.Is(u.Err, ErrNoEditor) {
		t.Errorf("error = %v, want ErrNoEditor", u.Err)
	}
	if starts, _ := h.rec.counts(); starts != 0 {
		t.Error("the recording started anyway")
	}
	h.dictateRaw() // still works
}
