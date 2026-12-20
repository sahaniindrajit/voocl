package sound

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

// play uses PlaySound from memory, in the background.
func play(wav []byte) {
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
