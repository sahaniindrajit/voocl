package parakeet

import (
	"math/rand/v2"
	"testing"
	"time"
)

// speech returns noise of the given length in seconds, quiet at the pauses,
// each 0.4 s long.
func speech(seconds float64, pauses ...float64) []int16 {
	r := rand.New(rand.NewPCG(1, 2))
	s := make([]int16, int(seconds*sampleRate))
	for i := range s {
		s[i] = int16(r.IntN(8000) - 4000)
	}
	for _, p := range pauses {
		start := int(p * sampleRate)
		for i := start; i < start+sampleRate*4/10 && i < len(s); i++ {
			s[i] /= 100
		}
	}
	return s
}

func TestSplit(t *testing.T) {
	tests := []struct {
		name    string
		samples []int16
		// want are the expected lengths in seconds, within 0.2 s. nil only
		// checks the general rules.
		want []float64
	}{
		{"nothing", nil, []float64{}},
		{"short", speech(3, 1), []float64{3}},
		{"longest single piece", speech(20), []float64{20}},
		{"cut at the pause", speech(30, 14), []float64{14.2, 15.8}},
		{"latest pause isn't special", speech(30, 5, 12), []float64{12.2, 17.8}},
		{"several", speech(60, 10, 25, 41), []float64{10.2, 15, 16, 18.8}},
		{"no pauses", speech(300), nil},
		{"just over the limit", speech(20.5), nil},
		{"silence", make([]int16, 50*sampleRate), nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			pieces := split(tt.samples)
			total := 0
			for i, p := range pieces {
				if len(p) == 0 || len(p) > maxPiece {
					t.Errorf("piece %d has %d samples, want 1 to %d", i, len(p), maxPiece)
				}
				if len(pieces) > 1 && len(p) < minRest {
					t.Errorf("piece %d is only %.1f s long", i, float64(len(p))/sampleRate)
				}
				if &p[0] != &tt.samples[total] {
					t.Errorf("piece %d doesn't continue where the last one ended", i)
				}
				total += len(p)
			}
			if total != len(tt.samples) {
				t.Errorf("pieces have %d samples, want %d", total, len(tt.samples))
			}
			if tt.want == nil {
				return
			}
			if len(pieces) != len(tt.want) {
				t.Fatalf("got %d pieces, want %d", len(pieces), len(tt.want))
			}
			for i, p := range pieces {
				if got := float64(len(p)) / sampleRate; got < tt.want[i]-0.2 || got > tt.want[i]+0.2 {
					t.Errorf("piece %d is %.2f s long, want about %.1f", i, got, tt.want[i])
				}
			}
		})
	}
}

func TestPauseFor(t *testing.T) {
	tests := []struct {
		draft time.Duration
		want  int // frames of 20 ms
	}{
		{0, 10},
		{300 * time.Millisecond, 10},
		{800 * time.Millisecond, 20},
		{5 * time.Second, 30},
	}
	for _, tt := range tests {
		if got := pauseFor(tt.draft); got != tt.want {
			t.Errorf("pauseFor(%v) = %d, want %d", tt.draft, got, tt.want)
		}
	}
}
