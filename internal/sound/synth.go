package sound

import (
	"math"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
)

const (
	rate = 44100
	// peak keeps the tones soft: about -14 dBFS at their loudest point.
	peak = 0.2
	// attack fades a note in, so it starts without a click.
	attack = 4 * time.Millisecond
	// release fades the whole tone out, so it ends without a click.
	release = 12 * time.Millisecond
	// warmth is the level of the second harmonic. A little of it makes a note
	// round instead of a pure test signal.
	warmth = 0.12
)

// note is a soft plucked note: a quick fade in, then an exponential decay.
type note struct {
	hz    float64
	at    time.Duration // when it starts in the tone
	decay time.Duration // time to fall to about a third
	gain  float64
}

// tone is a few overlapping notes.
type tone struct {
	notes []note
	len   time.Duration
}

// A4, E5 and E4 sit well below the shrill range: a rising fifth to start, the
// same notes falling to stop, and one low note for a failure.
const (
	e4 = 329.63
	a4 = 440.0
	e5 = 659.25
)

func design(t Tone) tone {
	switch t {
	case Start:
		return tone{len: 130 * time.Millisecond, notes: []note{
			{hz: a4, decay: 35 * time.Millisecond, gain: 0.8},
			{hz: e5, at: 45 * time.Millisecond, decay: 30 * time.Millisecond, gain: 1},
		}}
	case Stop:
		return tone{len: 130 * time.Millisecond, notes: []note{
			{hz: e5, decay: 30 * time.Millisecond, gain: 0.9},
			{hz: a4, at: 45 * time.Millisecond, decay: 35 * time.Millisecond, gain: 1},
		}}
	default:
		return tone{len: 150 * time.Millisecond, notes: []note{
			{hz: e4, decay: 45 * time.Millisecond, gain: 1},
		}}
	}
}

// render returns the samples of a tone, scaled so its loudest point is peak.
func render(t Tone) audio.Clip {
	d := design(t)
	mix := make([]float64, samplesIn(d.len))
	for _, n := range d.notes {
		addNote(mix, n)
	}
	fadeOut(mix)
	return audio.Clip{Samples: quantize(mix), SampleRate: rate}
}

func samplesIn(d time.Duration) int { return int(d.Seconds() * rate) }

// addNote mixes one note into mix.
func addNote(mix []float64, n note) {
	start, rise := samplesIn(n.at), float64(samplesIn(attack))
	tau := n.decay.Seconds() * rate
	for i := range len(mix) - start {
		level := n.gain * math.Exp(-float64(i)/tau)
		if fi := float64(i); fi < rise {
			level *= 0.5 - 0.5*math.Cos(math.Pi*fi/rise)
		}
		phase := 2 * math.Pi * n.hz * float64(i) / rate
		mix[start+i] += level * (math.Sin(phase) + warmth*math.Sin(2*phase)) / (1 + warmth)
	}
}

// fadeOut brings the end of mix smoothly to silence.
func fadeOut(mix []float64) {
	edge := min(samplesIn(release), len(mix))
	for i := range edge {
		mix[len(mix)-1-i] *= 0.5 - 0.5*math.Cos(math.Pi*float64(i)/float64(edge))
	}
}

// quantize scales mix to peak and converts it to 16-bit samples.
func quantize(mix []float64) []int16 {
	top := 0.0
	for _, v := range mix {
		top = max(top, math.Abs(v))
	}
	out := make([]int16, len(mix))
	if top == 0 {
		return out
	}
	for i, v := range mix {
		out[i] = int16(math.Round(v / top * peak * math.MaxInt16))
	}
	return out
}
