package session

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/settings"
)

func TestSetupErrorStopsBeforeRecording(t *testing.T) {
	tests := []struct {
		name   string
		change func(*Setup)
		err    error
	}{
		{"setup fails", nil, errBoom},
		{"no transcriber", func(s *Setup) { s.Transcriber = nil }, nil},
		{"style without cleaner", func(s *Setup) { s.Cleaner = nil }, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newHarness(t, settings.StyleClean)
			h.changeSetup(tt.change, tt.err)
			h.send(InputPushToTalkDown)
			u := h.expect(StateIdle, OutcomeFailed)
			if u.Err == nil || tt.err != nil && !errors.Is(u.Err, tt.err) {
				t.Errorf("Err = %v, want the setup error", u.Err)
			}
			h.send(InputPushToTalkUp)
			h.expectNoUpdate()
			if starts, _ := h.rec.counts(); starts != 0 {
				t.Error("the microphone was started")
			}
		})
	}
}

func TestSettingsApplyToTheNextDictation(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.dictateRaw()
	h.changeSetup(func(s *Setup) { s.Style = settings.StyleClean; s.Dictionary = []string{"Voocl"} }, nil)
	h.record(time.Second)
	h.expect(StateCleaning, OutcomeNone)
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	h.tr.set(func(f *fakeTranscriber) {
		if !slices.Equal(f.words, []string{"Voocl"}) {
			t.Errorf("transcriber got dictionary %q, want the new one", f.words)
		}
	})
}

func TestRetryWithBrokenSetupKeepsTheRecording(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.tr.set(func(f *fakeTranscriber) { f.err = errBoom })
	h.record(time.Second)
	h.expect(StateIdle, OutcomeFailed)
	h.changeSetup(nil, errBoom)
	h.send(InputRetry)
	if u := h.expect(StateIdle, OutcomeFailed); !u.CanRetry {
		t.Error("CanRetry = false, want the recording kept until the settings work")
	}
	h.changeSetup(nil, nil)
	h.tr.set(func(f *fakeTranscriber) { f.err = nil })
	h.send(InputRetry)
	h.expect(StateTranscribing, OutcomeNone)
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
}

func TestTextRulesApplyInEveryStyle(t *testing.T) {
	for _, style := range []settings.Style{settings.StyleRaw, settings.StyleClean} {
		t.Run(string(style), func(t *testing.T) {
			h := newHarness(t, style)
			h.changeSetup(func(s *Setup) { s.Rewrite = strings.ToUpper }, nil)
			h.record(time.Second)
			if style != settings.StyleRaw {
				h.expect(StateCleaning, OutcomeNone)
			}
			h.expect(StatePasting, OutcomeNone)
			h.expect(StateIdle, OutcomePasted)
			if got := h.paster.pastedTexts()[0]; !strings.HasPrefix(got, "HELLO WORLD") {
				t.Errorf("pasted %q, want the rules applied", got)
			}
		})
	}
	t.Run("rules that remove everything", func(t *testing.T) {
		h := newHarness(t, settings.StyleRaw)
		h.changeSetup(func(s *Setup) { s.Rewrite = func(string) string { return " " } }, nil)
		h.record(time.Second)
		h.expect(StateIdle, OutcomeDiscarded)
	})
}

func (h *harness) result() Result {
	h.t.Helper()
	select {
	case r := <-h.results:
		return r
	case <-time.After(waitTimeout):
		h.t.Fatal("no result")
		return Result{}
	}
}

func TestResult(t *testing.T) {
	cleaned := Result{
		Raw: "hello world", Final: "Hello world.", Mode: settings.ModeOpenAI, Style: settings.StyleClean,
		TranscribeModel: "fake-transcribe", CleanupModel: "fake-clean", Audio: 2 * time.Second, InputTokens: 30, OutputTokens: 10,
	}
	raw := Result{
		Raw: "hello world", Final: "hello world", Mode: settings.ModeOpenAI, Style: settings.StyleRaw,
		TranscribeModel: "fake-transcribe", Audio: 2 * time.Second,
	}
	tests := []struct {
		name     string
		style    settings.Style
		cleanErr error
		pasteErr error
		want     Result
	}{
		{"cleaned", settings.StyleClean, nil, nil, cleaned},
		{"raw", settings.StyleRaw, nil, nil, raw},
		{"cleanup failed counts as raw", settings.StyleClean, errBoom, nil, raw},
		{"failed paste is still reported", settings.StyleRaw, nil, errBoom, raw},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newHarness(t, tt.style)
			h.cl.set(func(f *fakeCleaner) { f.err = tt.cleanErr })
			g := newGate()
			h.paster.set(func(f *fakePaster) { f.err = tt.pasteErr; f.gate = g })
			h.record(time.Second)
			g.waitEntered(t)
			h.clock.Advance(700 * time.Millisecond)
			g.release()
			tt.want.Latency = 700 * time.Millisecond
			if got := h.result(); got != tt.want {
				t.Errorf("result = %+v, want %+v", got, tt.want)
			}
		})
	}
}

func TestPasteLastIsNotANewResult(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.dictateRaw()
	h.result()
	h.send(InputPasteLast)
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	if len(h.results) != 0 {
		t.Error("paste last was reported as a dictation")
	}
}

func TestPushToTalkCap(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.send(InputPushToTalkDown)
	h.expect(StateRecording, OutcomeNone)
	h.clock.Advance(PushToTalkCap - time.Second)
	h.expectNoUpdate()
	h.clock.Advance(time.Second)
	h.expect(StateTranscribing, OutcomeNone)
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	h.send(InputPushToTalkUp)
	h.expectNoUpdate()
}

type preparingTranscriber struct {
	fakeTranscriber
	prepared chan struct{}
}

func (p *preparingTranscriber) Prepare(context.Context) { close(p.prepared) }

func TestProvidersPrepareWhileRecording(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	tr := &preparingTranscriber{prepared: make(chan struct{})}
	h.changeSetup(func(s *Setup) { s.Transcriber = tr }, nil)
	h.send(InputPushToTalkDown)
	h.expect(StateRecording, OutcomeNone)
	select {
	case <-tr.prepared:
	case <-time.After(waitTimeout):
		t.Fatal("Prepare wasn't called while recording")
	}
}

func TestLastTextFromBefore(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.shutdown()
	p := &fakePaster{}
	updates := make(chan Update, 10)
	s, err := New(Options{
		Recorder: h.rec, Paster: p, Setup: h.nextSetup, Clock: h.clock, LastText: "from history",
		OnUpdate: func(u Update) { updates <- u },
	})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- s.Run(ctx) }()
	s.Send(InputPasteLast)
	for u := range updates {
		if u.State == StateIdle {
			break
		}
	}
	cancel()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if got := p.pastedTexts(); !slices.Equal(got, []string{"from history"}) {
		t.Errorf("pasted %q, want the text from history", got)
	}
}

func TestPasteOlderText(t *testing.T) {
	h := newHarness(t, settings.StyleRaw)
	h.dictateRaw()
	h.s.PasteText("from history")
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	h.send(InputPasteLast) // still the last dictation
	h.expect(StatePasting, OutcomeNone)
	h.expect(StateIdle, OutcomePasted)
	if got, want := h.paster.pastedTexts(), []string{"hello world", "from history", "hello world"}; !slices.Equal(got, want) {
		t.Errorf("pasted %q, want %q", got, want)
	}
	h.s.SetLastText("")
	h.send(InputPasteLast)
	h.s.PasteText("")
	h.expectNoUpdate()
}
