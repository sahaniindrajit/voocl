package session

import (
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/settings"
)

func TestCutEnter(t *testing.T) {
	tests := []struct {
		text, want string
		found      bool
	}{
		{"Sounds good. Press enter.", "Sounds good.", true},
		{"sounds good, press enter", "sounds good", true},
		{"Sounds good — Press Enter!", "Sounds good", true},
		{"Press enter.", "", true},
		{"Press enter to go on.", "Press enter to go on.", false},
		{"The gas is under compress enter", "The gas is under compress enter", false},
		{"", "", false},
	}
	for _, tt := range tests {
		if got, found := cutEnter(tt.text); got != tt.want || found != tt.found {
			t.Errorf("cutEnter(%q) = %q, %v, want %q, %v", tt.text, got, found, tt.want, tt.found)
		}
	}
}

func TestPressEnter(t *testing.T) {
	tests := []struct {
		name       string
		on         bool
		spoken     string
		copiedOnly bool
		err        error // of pressing Enter
		want       []string
		enters     int
		outcome    Outcome
	}{
		{"after the text", true, "Hello. Press enter.", false, nil, []string{"Hello."}, 1, OutcomePasted},
		{"alone", true, "Press enter.", false, nil, nil, 1, OutcomePasted},
		{"switched off", false, "Hello. Press enter.", false, nil, []string{"Hello. Press enter."}, 0, OutcomePasted},
		{"not said", true, "Hello.", false, nil, []string{"Hello."}, 0, OutcomePasted},
		{"text only copied", true, "Hello. Press enter.", true, nil, []string{"Hello."}, 0, OutcomeCopied},
		{"key refused", true, "Hello. Press enter.", false, errors.New("refused"), []string{"Hello."}, 1, OutcomePasted},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newHarness(t, settings.StyleRaw)
			h.tr.set(func(f *fakeTranscriber) { f.text = tt.spoken })
			h.paster.set(func(f *fakePaster) { f.copiedOnly, f.enterErr = tt.copiedOnly, tt.err })
			h.changeSetup(func(s *Setup) { s.PressEnter = tt.on }, nil)
			h.record(time.Second)
			h.expect(StatePasting, OutcomeNone)
			h.expect(StateIdle, tt.outcome)
			if got := h.paster.pastedTexts(); !slices.Equal(got, tt.want) {
				t.Errorf("pasted %q, want %q", got, tt.want)
			}
			if h.paster.enters != tt.enters {
				t.Errorf("pressed Enter %d times, want %d", h.paster.enters, tt.enters)
			}
			if results := len(h.results); results != len(tt.want) {
				t.Errorf("%d results, want %d", results, len(tt.want))
			}
			// The command belongs to this dictation only.
			h.paster.set(func(f *fakePaster) { f.copiedOnly = false })
			h.tr.set(func(f *fakeTranscriber) { f.text = "Again." })
			h.dictateRaw()
			if h.paster.enters != tt.enters {
				t.Error("Enter was pressed for the next dictation too")
			}
		})
	}
}
