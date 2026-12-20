//go:build !windows && !linux

package sound

import "github.com/sahaniindrajit/voocl/internal/audio"

type playable struct{}

func prepare(audio.Clip) playable { return playable{} }

type output struct{}

// play does nothing yet on other systems (ROADMAP.md, M7).
func (output) play(playable) {}
