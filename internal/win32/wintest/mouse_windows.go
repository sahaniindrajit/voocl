package wintest

import (
	"testing"
	"unsafe"
)

// mouseInput mirrors INPUT with a MOUSEINPUT inside.
type mouseInput struct {
	typ       uint32
	_         uint32
	dx, dy    int32
	data      uint32
	flags     uint32
	time      uint32
	_         uint32
	extraInfo uintptr
}

// PressMouse presses or releases an extra mouse button: 1 is the fourth button
// and 2 the fifth (SendInput).
func PressMouse(t testing.TB, button uint32, down bool) {
	t.Helper()
	const xDown, xUp = 0x0080, 0x0100
	in := mouseInput{data: button, flags: xUp}
	if down {
		in.flags = xDown
	}
	if n, _, err := procSendInput.Call(1, uintptr(unsafe.Pointer(&in)), unsafe.Sizeof(in)); n != 1 {
		t.Fatalf("press mouse button: %v", err)
	}
}
