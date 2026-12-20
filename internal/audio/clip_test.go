package audio

import (
	"bytes"
	"encoding/hex"
	"strings"
	"testing"
	"time"
)

func TestClipDuration(t *testing.T) {
	tests := []struct {
		name string
		clip Clip
		want time.Duration
	}{
		{"empty", Clip{SampleRate: SampleRate}, 0},
		{"one second", Clip{Samples: make([]int16, SampleRate), SampleRate: SampleRate}, time.Second},
		{"half a second", Clip{Samples: make([]int16, SampleRate/2), SampleRate: SampleRate}, 500 * time.Millisecond},
		{"one sample", Clip{Samples: make([]int16, 1), SampleRate: SampleRate}, time.Second / SampleRate},
		{"other sample rate", Clip{Samples: make([]int16, 8000), SampleRate: 8000}, time.Second},
		{"zero sample rate", Clip{Samples: make([]int16, 100)}, 0},
		{"negative sample rate", Clip{Samples: make([]int16, 100), SampleRate: -1}, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.clip.Duration(); got != tt.want {
				t.Errorf("Duration() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestClipIsSilent(t *testing.T) {
	tests := []struct {
		name    string
		samples []int16
		want    bool
	}{
		{"empty", nil, true},
		{"zeros", make([]int16, 100), true},
		{"microphone noise", []int16{30, -42, 110, -200, 200}, true},
		{"quiet speech", []int16{30, 900, -12}, false},
		{"negative peak only", []int16{0, -201}, false},
		{"lowest value", []int16{-32768}, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := (Clip{Samples: tt.samples, SampleRate: SampleRate}).IsSilent(); got != tt.want {
				t.Errorf("IsSilent() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestClipWAV(t *testing.T) {
	// A 3-sample file written by hand from the WAV format description.
	want, err := hex.DecodeString(strings.ReplaceAll(
		"52494646 2a000000 57415645 "+ // RIFF, 42 bytes follow, WAVE
			"666d7420 10000000 0100 0100 803e0000 007d0000 0200 1000 "+ // PCM, mono, 16 kHz, 32000 B/s, 2 B, 16 bit
			"64617461 06000000 0100 ffff ff7f", " ", "")) // data, 6 bytes: 1, -1, 32767
	if err != nil {
		t.Fatal(err)
	}
	got := Clip{Samples: []int16{1, -1, 32767}, SampleRate: SampleRate}.WAV()
	if !bytes.Equal(got, want) {
		t.Errorf("WAV() = %x, want %x", got, want)
	}
}
