package mute

import (
	"errors"
	"testing"
	"unsafe"

	"github.com/sahaniindrajit/voocl/internal/win32"
)

// isMuted reads the default speakers' state. It skips the test without
// speakers, as on most CI machines.
func isMuted(t *testing.T) bool {
	t.Helper()
	var muted bool
	err := win32.WithDeviceEnumerator(func(enumerator *win32.Object) error {
		device, err := win32.DefaultDevice(enumerator, win32.FlowRender, win32.RoleConsole)
		if err != nil {
			return err
		}
		defer device.Release()
		volume, err := endpointVolume(device)
		if err != nil {
			return err
		}
		defer volume.Release()
		var on int32
		err = volume.Call(volumeGetMute, uintptr(unsafe.Pointer(&on)))
		muted = on != 0
		return err
	})
	if errors.Is(err, win32.ErrNotFound) {
		t.Skip("no speakers")
	}
	if err != nil {
		t.Fatal(err)
	}
	return muted
}

func TestMuteSpeakersWithoutSpeakers(t *testing.T) {
	// Also without a sound device this must not be an error.
	restore, err := muteSpeakers()
	if err != nil {
		t.Fatal(err)
	}
	if restore != nil {
		if err := restore(); err != nil {
			t.Fatal(err)
		}
	}
}

func TestMuteRealSpeakers(t *testing.T) {
	if isMuted(t) {
		t.Skip("the speakers are muted already")
	}
	restore, err := muteSpeakers()
	if err != nil || restore == nil {
		t.Fatalf("muteSpeakers() = %v", err)
	}
	if !isMuted(t) {
		t.Error("not muted")
	}
	if again, err := muteSpeakers(); err != nil || again != nil {
		t.Errorf("muting muted speakers: %v, and restore would unmute them", err)
	}
	if err := restore(); err != nil {
		t.Fatal(err)
	}
	if isMuted(t) {
		t.Error("still muted")
	}
}
