package usage

import (
	"math"
	"path/filepath"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/database"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

func TestCost(t *testing.T) {
	tests := []struct {
		name            string
		transcribe      string
		audio           time.Duration
		cleanup         string
		input, output   int
		want            float64
		wantKnownPrices bool
	}{
		{"openai", "gpt-transcribe", 2 * time.Minute, "gpt-6-luna", 1000, 200, 0.009 + 0.0001 + 0.0001, true},
		{"raw", "gpt-transcribe", 30 * time.Second, "", 0, 0, 0.00225, true},
		{"local", "parakeet-tdt-0.6b-v2", time.Hour, "", 0, 0, 0, true},
		{"claude", "parakeet-tdt-0.6b-v2", time.Minute, "claude-haiku-5-5", 1_000_000, 1_000_000, 0.6, true},
		{"unknown transcription", "new-model", time.Minute, "gpt-6-luna", 1_000_000, 0, 0.1, false},
		{"unknown cleanup", "gpt-transcribe", time.Minute, "new-model", 5, 5, 0.0045, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, known := Cost(tt.transcribe, tt.audio, tt.cleanup, tt.input, tt.output)
			if math.Abs(got-tt.want) > 1e-9 || known != tt.wantKnownPrices {
				t.Errorf("Cost() = %v, %v, want %v, %v", got, known, tt.want, tt.wantKnownPrices)
			}
		})
	}
}

func TestDefaultModelsHavePrices(t *testing.T) {
	m := settings.Default().Models
	for _, cleanup := range []string{m.OpenAICleanup, m.AnthropicCleanup} {
		if _, known := Cost(m.OpenAITranscribe, time.Minute, cleanup, 1, 1); !known {
			t.Errorf("no price for %s with %s", m.OpenAITranscribe, cleanup)
		}
	}
}

func TestTotals(t *testing.T) {
	tests := []struct {
		name      string
		in        Totals
		wantWPM   int
		wantSaved time.Duration
	}{
		{"typical", Totals{Words: 400, Audio: 3 * time.Minute}, 133, 7 * time.Minute},
		{"nothing", Totals{}, 0, 0},
		{"slower than typing", Totals{Words: 4, Audio: time.Minute}, 4, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.in.WordsPerMinute(); got != tt.wantWPM {
				t.Errorf("WordsPerMinute() = %d, want %d", got, tt.wantWPM)
			}
			if got := tt.in.TimeSaved(); got != tt.wantSaved {
				t.Errorf("TimeSaved() = %v, want %v", got, tt.wantSaved)
			}
		})
	}
}

func TestSummary(t *testing.T) {
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	now := time.Date(2026, 3, 31, 23, 30, 0, 0, time.Local)
	s := NewStore(db, clock.NewFake(now))
	if got, err := s.Summary(t.Context()); err != nil || got != (Summary{}) {
		t.Errorf("empty Summary() = %+v, %v", got, err)
	}
	one := Totals{Dictations: 1, Words: 10, Audio: 6 * time.Second, CostUSD: 0.5}
	for _, daysAgo := range []int{0, 0, 6, 7, 29, 30, 400} {
		if err := Add(t.Context(), db, now.AddDate(0, 0, -daysAgo), one); err != nil {
			t.Fatal(err)
		}
	}
	got, err := s.Summary(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	times := func(n int) Totals {
		return Totals{Dictations: n, Words: 10 * n, Audio: time.Duration(n) * 6 * time.Second, CostUSD: 0.5 * float64(n)}
	}
	if want := (Summary{Today: times(2), Week: times(3), Month: times(5), AllTime: times(7)}); got != want {
		t.Errorf("Summary() = %+v, want %+v", got, want)
	}
}
