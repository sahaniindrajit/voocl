package audio

import (
	"context"
	"errors"
	"log/slog"
	"math"
	"slices"
	"testing"
)

type fakeDriver struct {
	missing map[string]bool // device IDs that fail with ErrNoMicrophone
	err     error           // returned by every open
	opened  []string
	feed    func([]int16)
	streams int // open streams
	closed  bool
}

func (d *fakeDriver) devices() ([]Device, error) {
	return []Device{{ID: "a", Name: "Headset", Default: true}}, d.err
}

func (d *fakeDriver) open(id string, onSamples func([]int16)) (stream, error) {
	d.opened = append(d.opened, id)
	if d.err != nil {
		return nil, d.err
	}
	if d.missing[id] {
		return nil, ErrNoMicrophone
	}
	d.feed = onSamples
	d.streams++
	return fakeStream{d}, nil
}

func (d *fakeDriver) close() { d.closed = true }

type fakeStream struct{ d *fakeDriver }

func (s fakeStream) close() { s.d.streams-- }

func newTestRecorder(d *fakeDriver, deviceID string, onFallback func()) *Recorder {
	return &Recorder{
		opts:   RecorderOptions{DeviceID: func() string { return deviceID }, OnFallback: onFallback},
		log:    slog.New(slog.DiscardHandler),
		driver: d,
	}
}

func TestRecorderReturnsWhatWasRecorded(t *testing.T) {
	d := &fakeDriver{}
	r := newTestRecorder(d, "", nil)
	for _, want := range [][]int16{{1, 2, 3, 4}, {9, 8}} {
		if err := r.Start(t.Context()); err != nil {
			t.Fatalf("Start() = %v", err)
		}
		buf := slices.Clone(want[:2])
		d.feed(buf)
		buf[0] = -1 // the driver reuses its buffer
		d.feed(want[2:])
		if soFar, ok := r.Recorded(1); !ok || !slices.Equal(soFar, want[1:]) {
			t.Errorf("Recorded(1) = %v, %v, want %v", soFar, ok, want[1:])
		}
		if soFar, ok := r.Recorded(9); !ok || len(soFar) != 0 {
			t.Errorf("Recorded(9) = %v, %v, want nothing yet", soFar, ok)
		}
		clip, err := r.Stop(t.Context())
		if err != nil {
			t.Fatalf("Stop() = %v", err)
		}
		if !slices.Equal(clip.Samples, want) || clip.SampleRate != SampleRate {
			t.Errorf("clip = %v at %d Hz, want %v at %d Hz", clip.Samples, clip.SampleRate, want, SampleRate)
		}
		if d.streams != 0 {
			t.Errorf("%d streams still open after Stop", d.streams)
		}
		if _, ok := r.Recorded(0); ok {
			t.Error("Recorded() still has a recording after Stop")
		}
	}
}

func TestRecorderStartErrors(t *testing.T) {
	canceled, cancel := context.WithCancel(t.Context())
	cancel()
	tests := []struct {
		name string
		ctx  context.Context
		err  error
		want error
	}{
		{"no microphone", t.Context(), ErrNoMicrophone, ErrNoMicrophone},
		{"busy", t.Context(), ErrBusy, ErrBusy},
		{"denied", t.Context(), ErrDenied, ErrDenied},
		{"canceled", canceled, nil, context.Canceled},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			d := &fakeDriver{err: tt.err}
			r := newTestRecorder(d, "", nil)
			if err := r.Start(tt.ctx); !errors.Is(err, tt.want) {
				t.Fatalf("Start() = %v, want %v", err, tt.want)
			}
			// A failed start must not block the next one.
			d.err = nil
			if err := r.Start(t.Context()); err != nil {
				t.Errorf("Start() after a failure = %v", err)
			}
		})
	}
}

func TestRecorderFallsBackToDefaultDevice(t *testing.T) {
	tests := []struct {
		name         string
		driver       *fakeDriver
		wantOpened   []string
		wantFallback bool
		wantErr      error
	}{
		{"chosen device works", &fakeDriver{}, []string{"usb"}, false, nil},
		{"chosen device missing", &fakeDriver{missing: map[string]bool{"usb": true}}, []string{"usb", ""}, true, nil},
		{"both missing", &fakeDriver{missing: map[string]bool{"usb": true, "": true}}, []string{"usb", ""}, false, ErrNoMicrophone},
		{"busy device doesn't fall back", &fakeDriver{err: ErrBusy}, []string{"usb"}, false, ErrBusy},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			fellBack := false
			r := newTestRecorder(tt.driver, "usb", func() { fellBack = true })
			if err := r.Start(t.Context()); !errors.Is(err, tt.wantErr) {
				t.Fatalf("Start() = %v, want %v", err, tt.wantErr)
			}
			if !slices.Equal(tt.driver.opened, tt.wantOpened) {
				t.Errorf("opened %q, want %q", tt.driver.opened, tt.wantOpened)
			}
			if fellBack != tt.wantFallback {
				t.Errorf("OnFallback called = %v, want %v", fellBack, tt.wantFallback)
			}
		})
	}
}

func TestRecorderMisuse(t *testing.T) {
	d := &fakeDriver{}
	r := newTestRecorder(d, "", nil)
	if _, err := r.Stop(t.Context()); err == nil {
		t.Error("Stop() before Start succeeded, want an error")
	}
	if err := r.Start(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := r.Start(t.Context()); err == nil {
		t.Error("second Start() succeeded, want an error")
	}
	r.Close()
	if d.streams != 0 || !d.closed {
		t.Errorf("after Close: %d streams open, driver closed = %v", d.streams, d.closed)
	}
}

func TestRecorderLevel(t *testing.T) {
	d := &fakeDriver{}
	r := newTestRecorder(d, "", nil)
	if err := r.Start(t.Context()); err != nil {
		t.Fatal(err)
	}
	d.feed([]int16{8000, -8000})
	if got := r.Level(); got <= 0.5 || got >= 1 {
		t.Errorf("Level() while speaking = %v, want between 0.5 and 1", got)
	}
	if _, err := r.Stop(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got := r.Level(); got != 0 {
		t.Errorf("Level() after Stop = %v, want 0", got)
	}
}

func TestLoudness(t *testing.T) {
	tests := []struct {
		name    string
		samples []int16
		want    float32
	}{
		{"nothing", nil, 0},
		{"digital silence", []int16{0, 0}, 0},
		{"below the floor", []int16{10, -10}, 0},
		{"full scale", []int16{math.MaxInt16, -math.MaxInt16}, 1},
	}
	for _, tt := range tests {
		if got := loudness(tt.samples); got != tt.want {
			t.Errorf("loudness(%s) = %v, want %v", tt.name, got, tt.want)
		}
	}
}
