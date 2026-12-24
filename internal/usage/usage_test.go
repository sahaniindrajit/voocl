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

func TestDays(t *testing.T) {
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	now := time.Date(2026, 3, 2, 23, 30, 0, 0, time.Local)
	s := NewStore(db, clock.NewFake(now))
	one := Totals{Dictations: 1, Words: 10, Audio: 6 * time.Second}
	for _, daysAgo := range []int{0, 0, 2, 3, 40} {
		if err := Add(t.Context(), db, now.AddDate(0, 0, -daysAgo), one); err != nil {
			t.Fatal(err)
		}
	}
	tests := []struct {
		name string
		n    int
		want []Day
	}{
		{"none", 0, nil},
		{"today", 1, []Day{{"2026-03-02", 20, 2, 12 * time.Second}}},
		{"three days across a month", 3, []Day{
			{"2026-02-28", 10, 1, 6 * time.Second},
			{"2026-03-01", 0, 0, 0},
			{"2026-03-02", 20, 2, 12 * time.Second},
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := s.Days(t.Context(), tt.n)
			if err != nil {
				t.Fatal(err)
			}
			if len(got) != len(tt.want) {
				t.Fatalf("Days(%d) = %+v, want %+v", tt.n, got, tt.want)
			}
			for i := range got {
				if got[i] != tt.want[i] {
					t.Errorf("Days(%d)[%d] = %+v, want %+v", tt.n, i, got[i], tt.want[i])
				}
			}
		})
	}
	if got, err := s.Days(t.Context(), 30); err != nil || len(got) != 30 || got[29].Words != 20 {
		t.Errorf("Days(30) = %d days, %v", len(got), err)
	}
}

func TestStreaksOf(t *testing.T) {
	tests := []struct {
		name  string
		days  []string
		today string
		want  Streaks
	}{
		{"nothing yet", nil, "2026-03-02", Streaks{}},
		{"only today", []string{"2026-03-02"}, "2026-03-02", Streaks{Current: 1, Longest: 1, ActiveDays: 1}},
		{"three days up to today", []string{"2026-02-28", "2026-03-01", "2026-03-02"}, "2026-03-02", Streaks{Current: 3, Longest: 3, ActiveDays: 3}},
		{"nothing yet today keeps the streak", []string{"2026-02-28", "2026-03-01"}, "2026-03-02", Streaks{Current: 2, Longest: 2, ActiveDays: 2}},
		{"a missed day ends it", []string{"2026-02-27", "2026-02-28"}, "2026-03-02", Streaks{Current: 0, Longest: 2, ActiveDays: 2}},
		{"an older run is the longest", []string{"2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-03-01", "2026-03-02"}, "2026-03-02", Streaks{Current: 2, Longest: 4, ActiveDays: 6}},
		{"across a year", []string{"2025-12-30", "2025-12-31", "2026-01-01"}, "2026-01-01", Streaks{Current: 3, Longest: 3, ActiveDays: 3}},
		{"across a leap day", []string{"2028-02-28", "2028-02-29", "2028-03-01"}, "2028-03-01", Streaks{Current: 3, Longest: 3, ActiveDays: 3}},
		{"an unreadable day is skipped", []string{"soon", "2026-03-01", "2026-03-02"}, "2026-03-02", Streaks{Current: 2, Longest: 2, ActiveDays: 2}},
		{"a clock set back", []string{"2026-03-05"}, "2026-03-02", Streaks{Current: 0, Longest: 1, ActiveDays: 1}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := streaksOf(tt.days, tt.today); got != tt.want {
				t.Errorf("streaksOf() = %+v, want %+v", got, tt.want)
			}
		})
	}
}

func TestStreaks(t *testing.T) {
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	now := time.Date(2026, 3, 2, 9, 0, 0, 0, time.Local)
	s := NewStore(db, clock.NewFake(now))
	if got, err := s.Streaks(t.Context()); err != nil || got != (Streaks{}) {
		t.Fatalf("Streaks() = %+v, %v, want none", got, err)
	}
	one := Totals{Dictations: 1, Words: 10, Audio: 6 * time.Second}
	for _, daysAgo := range []int{1, 1, 2, 3, 10, 11, 12, 13, 14} {
		if err := Add(t.Context(), db, now.AddDate(0, 0, -daysAgo), one); err != nil {
			t.Fatal(err)
		}
	}
	want := Streaks{Current: 3, Longest: 5, ActiveDays: 8}
	if got, err := s.Streaks(t.Context()); err != nil || got != want {
		t.Errorf("Streaks() = %+v, %v, want %+v", got, err, want)
	}
}
