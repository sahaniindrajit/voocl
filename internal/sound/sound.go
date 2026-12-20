// Package sound plays the short tones that mark the start, the end and the
// failure of a dictation. They're generated, so there are no sound files.
package sound

import (
	"math"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
)

// Tone is one of the sounds.
type Tone int

// The sounds.
const (
	Start Tone = iota
	Stop
	Error
)

const (
	rate = 44100
	// volume keeps the tones quiet: about -20 dBFS.
	volume = 0.1
	// fade avoids clicks at the edges of a note.
	fade = 8 * time.Millisecond
)

type note struct {
	hz  float64
	len time.Duration
}

// notes are short and simple: up when listening starts, down when it ends.
func notes(t Tone) []note {
	switch t {
	case Start:
		return []note{{587.33, 55 * time.Millisecond}, {880, 80 * time.Millisecond}}
	case Stop:
		return []note{{880, 55 * time.Millisecond}, {587.33, 80 * time.Millisecond}}
	default:
		return []note{{311.13, 80 * time.Millisecond}, {233.08, 110 * time.Millisecond}}
	}
}

// render returns the samples of a tone.
func render(t Tone) audio.Clip {
	var samples []int16
	for _, n := range notes(t) {
		count := int(n.len.Seconds() * rate)
		edge := fade.Seconds() * rate
		for i := range count {
			level := min(1, float64(i)/edge, float64(count-i)/edge)
			// A soft second harmonic makes it sound less like a test signal.
			phase := 2 * math.Pi * n.hz * float64(i) / rate
			v := (math.Sin(phase) + 0.25*math.Sin(2*phase)) / 1.25
			samples = append(samples, int16(v*level*volume*math.MaxInt16))
		}
	}
	return audio.Clip{Samples: samples, SampleRate: rate}
}

// Player plays tones. Create it with NewPlayer.
type Player struct {
	tones map[Tone]playable
	out   output
}

// NewPlayer returns a Player.
func NewPlayer() *Player {
	p := &Player{tones: map[Tone]playable{}}
	for _, t := range []Tone{Start, Stop, Error} {
		p.tones[t] = prepare(render(t))
	}
	return p
}

// Play starts a tone and returns right away. A tone that's still playing is
// cut off. Problems are ignored: the tones are only a nicety.
func (p *Player) Play(t Tone) { p.out.play(p.tones[t]) }
