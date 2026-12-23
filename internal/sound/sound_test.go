package sound

import (
	"math"
	"testing"
	"time"
)

func TestTones(t *testing.T) {
	tests := []struct {
		name string
		tone Tone
	}{
		{"start", Start},
		{"stop", Stop},
		{"error", Error},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			samples := render(tt.tone).Samples
			length := time.Duration(len(samples)) * time.Second / rate
			if length < 90*time.Millisecond || length > 160*time.Millisecond {
				t.Errorf("tone is %v long, want 90 to 160 ms", length)
			}
			var top, jump, sum float64
			for i, s := range samples {
				v := float64(s)
				top = max(top, math.Abs(v))
				sum += v
				if i > 0 {
					jump = max(jump, math.Abs(v-float64(samples[i-1])))
				}
			}
			// -14 dBFS is about 6550.
			if top < 6000 || top > 7000 {
				t.Errorf("peak is %v, want about -14 dBFS", top)
			}
			if first, last := samples[0], samples[len(samples)-1]; first != 0 || last != 0 {
				t.Errorf("tone runs from %d to %d, want silence at both ends so it doesn't click", first, last)
			}
			// A sine at the highest note and this peak moves at most ~620 a sample.
			if jump > 900 {
				t.Errorf("largest step between samples is %v, which clicks", jump)
			}
			if dc := sum / float64(len(samples)); math.Abs(dc) > 100 {
				t.Errorf("average level is %v, want no DC offset", dc)
			}
		})
	}
}

func TestStartRisesAndStopFalls(t *testing.T) {
	start, stop := design(Start).notes, design(Stop).notes
	if start[0].hz >= start[len(start)-1].hz {
		t.Error("the start tone should rise")
	}
	if stop[0].hz <= stop[len(stop)-1].hz {
		t.Error("the stop tone should fall")
	}
	for _, d := range []tone{design(Start), design(Stop), design(Error)} {
		for _, n := range d.notes {
			if n.hz > 700 {
				t.Errorf("note at %v Hz is too high to be gentle", n.hz)
			}
		}
	}
}

func TestPlayer(t *testing.T) {
	NewPlayer().Play(Start) // must not crash, also without a sound device
}
