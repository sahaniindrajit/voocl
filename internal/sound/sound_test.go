package sound

import (
	"encoding/binary"
	"testing"
	"time"
)

func TestTones(t *testing.T) {
	for _, tone := range []Tone{Start, Stop, Error} {
		wav := render(tone)
		if string(wav[:4]) != "RIFF" {
			t.Fatalf("tone %d isn't a WAV file", tone)
		}
		data := wav[44:]
		length := time.Duration(len(data)/2) * time.Second / rate
		if length < 50*time.Millisecond || length >= 200*time.Millisecond {
			t.Errorf("tone %d is %v long, want under 200 ms", tone, length)
		}
		var peak int16
		for i := 0; i < len(data); i += 2 {
			peak = max(peak, int16(binary.LittleEndian.Uint16(data[i:])))
		}
		if peak < 1500 || peak > 3500 {
			t.Errorf("tone %d has a peak of %d, want it quiet but audible", tone, peak)
		}
		if first := int16(binary.LittleEndian.Uint16(data)); first != 0 {
			t.Errorf("tone %d starts at %d, which clicks", tone, first)
		}
	}
	NewPlayer().Play(Start) // must not crash, also without a sound device
}
