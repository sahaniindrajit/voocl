package sound

import (
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/audio"
)

// playable is a WAV file in memory. It's kept for as long as the Player,
// because Windows reads it while playing.
type playable []byte

func prepare(c audio.Clip) playable { return c.WAV() }

type output struct{}

// play uses PlaySound from memory, in the background.
func (output) play(wav playable) {
	const (
		sndAsync     = 0x0001
		sndNoDefault = 0x0002
		sndMemory    = 0x0004
	)
	proc := windows.NewLazySystemDLL("winmm.dll").NewProc("PlaySoundW")
	if proc.Find() != nil {
		return
	}
	_, _, _ = proc.Call(uintptr(unsafe.Pointer(&wav[0])), 0, sndAsync|sndNoDefault|sndMemory) // only a nicety
}
