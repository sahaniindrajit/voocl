package engine

import (
	"context"

	"github.com/sahaniindrajit/voocl/internal/audio"
)

// Microphones lists the microphones that are connected.
func (e *Engine) Microphones() ([]audio.Device, error) { return e.parts.recorder.Devices() }

// StartMicrophoneTest listens to the microphone with the given ID, or the
// default one, so the user can see whether it works. What it hears is dropped.
// A test that's already running is replaced.
func (e *Engine) StartMicrophoneTest(ctx context.Context, deviceID string) error {
	e.StopMicrophoneTest()
	r, err := e.parts.newTest(deviceID)
	if err != nil {
		return err
	}
	if err := r.Start(ctx); err != nil {
		r.Close()
		return err
	}
	e.mu.Lock()
	old, closing := e.micTest, e.closing
	if !closing {
		e.micTest, r = r, old
	}
	e.mu.Unlock()
	if r != nil { // one that was started meanwhile, or ours if the app is closing
		r.Close()
	}
	return nil
}

// MicrophoneLevel returns how loud the tested microphone is, from 0 to 1.
func (e *Engine) MicrophoneLevel() float32 {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.micTest == nil {
		return 0
	}
	return e.micTest.Level()
}

// StopMicrophoneTest ends the test, if one is running.
func (e *Engine) StopMicrophoneTest() {
	e.mu.Lock()
	r := e.micTest
	e.micTest = nil
	e.mu.Unlock()
	if r != nil {
		r.Close()
	}
}
