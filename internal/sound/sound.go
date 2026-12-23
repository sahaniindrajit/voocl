// Package sound plays the short tones that mark the start, the end and the
// failure of a dictation. They're generated, so there are no sound files.
package sound

// Tone is one of the sounds.
type Tone int

// The sounds.
const (
	Start Tone = iota
	Stop
	Error
)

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
