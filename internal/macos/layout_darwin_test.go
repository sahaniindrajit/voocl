package macos

import (
	"os"
	"runtime"
	"testing"
)

// KeyFor asks on the main thread, which the app keeps running. LockOSThread
// in init keeps TestMain there.
func init() { runtime.LockOSThread() }

func TestMain(m *testing.M) {
	go func() { os.Exit(m.Run()) }()
	runMainLoop()
}

func TestKeyFor(t *testing.T) {
	const none = 0xFFFF
	tests := []struct {
		r    rune
		want uint16
	}{
		// The runners have a US keyboard.
		{'v', KeyV},
		{'c', KeyC},
		{'q', 0x0C},
		{'ж', none},
		{'😀', none},
	}
	for _, tt := range tests {
		if got := KeyFor(tt.r, none); got != tt.want {
			t.Errorf("KeyFor(%q) = %#x, want %#x", tt.r, got, tt.want)
		}
	}
}
