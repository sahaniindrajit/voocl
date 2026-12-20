package audio

import (
	"errors"
	"testing"
)

// TestRealDriver uses whatever microphones the computer has. CI runners have
// none, which checks the "no microphone" error.
func TestRealDriver(t *testing.T) {
	r, err := NewRecorder(RecorderOptions{})
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	devices, err := r.Devices()
	if err != nil && !errors.Is(err, ErrNoMicrophone) {
		t.Fatalf("Devices() = %v", err)
	}
	t.Logf("%d microphones", len(devices))
	if _, err := r.driver.open("00ff", func([]int16) {}); !errors.Is(err, ErrNoMicrophone) {
		t.Errorf("open() with an unplugged microphone = %v, want ErrNoMicrophone", err)
	}
	err = r.Start(t.Context())
	if len(devices) == 0 {
		if !errors.Is(err, ErrNoMicrophone) {
			t.Fatalf("Start() without a microphone = %v, want ErrNoMicrophone", err)
		}
		return
	}
	if err != nil {
		t.Fatalf("Start() = %v", err)
	}
	if _, err := r.Stop(t.Context()); err != nil {
		t.Fatalf("Stop() = %v", err)
	}
	// Opening by ID exercises the pinned device ID.
	r.opts.DeviceID = func() string { return devices[0].ID }
	if err := r.Start(t.Context()); err != nil {
		t.Fatalf("Start() with a chosen device = %v", err)
	}
	if _, err := r.Stop(t.Context()); err != nil {
		t.Fatalf("Stop() = %v", err)
	}
}
