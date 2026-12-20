package sound

import (
	"slices"
	"testing"
	"time"
)

func TestTones(t *testing.T) {
	for _, tone := range []Tone{Start, Stop, Error} {
		samples := render(tone).Samples
		length := time.Duration(len(samples)) * time.Second / rate
		if length < 50*time.Millisecond || length >= 200*time.Millisecond {
			t.Errorf("tone %d is %v long, want under 200 ms", tone, length)
		}
		peak := slices.Max(samples)
		if peak < 1500 || peak > 3500 {
			t.Errorf("tone %d has a peak of %d, want it quiet but audible", tone, peak)
		}
		if samples[0] != 0 {
			t.Errorf("tone %d starts at %d, which clicks", tone, samples[0])
		}
	}
	NewPlayer().Play(Start) // must not crash, also without a sound device
}
