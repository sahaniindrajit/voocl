package audio

import (
	"encoding/binary"
	"time"
)

// SampleRate is the capture rate used for all recordings, in samples per second.
const SampleRate = 16000

// Clip is a recording held in memory: mono, 16-bit PCM samples.
type Clip struct {
	Samples    []int16
	SampleRate int
}

// Duration returns the length of the recording.
func (c Clip) Duration() time.Duration {
	if c.SampleRate <= 0 {
		return 0
	}
	return time.Duration(len(c.Samples)) * time.Second / time.Duration(c.SampleRate)
}

// silencePeak is the loudest a recording can be and still count as silence:
// about -44 dBFS, above the noise of a typical microphone and well below
// quiet speech.
const silencePeak = 200

// IsSilent reports whether the recording contains nothing worth transcribing.
// Speech models tend to invent text for silent audio.
func (c Clip) IsSilent() bool {
	for _, s := range c.Samples {
		if s > silencePeak || s < -silencePeak {
			return false
		}
	}
	return true
}

const (
	wavHeaderSize  = 44
	bytesPerSample = 2
)

// WAV returns the recording as a WAV file.
func (c Clip) WAV() []byte {
	dataSize := len(c.Samples) * bytesPerSample
	b := make([]byte, 0, wavHeaderSize+dataSize)
	u16 := func(v int) { b = binary.LittleEndian.AppendUint16(b, uint16(v)) } //nolint:gosec // small constants
	u32 := func(v int) { b = binary.LittleEndian.AppendUint32(b, uint32(v)) } //nolint:gosec // recordings are far below 4 GB

	b = append(b, "RIFF"...)
	u32(wavHeaderSize - 8 + dataSize)
	b = append(b, "WAVEfmt "...)
	u32(16) // size of the format section
	u16(1)  // PCM
	u16(1)  // mono
	u32(c.SampleRate)
	u32(c.SampleRate * bytesPerSample)
	u16(bytesPerSample)
	u16(8 * bytesPerSample)
	b = append(b, "data"...)
	u32(dataSize)
	for _, s := range c.Samples {
		b = binary.LittleEndian.AppendUint16(b, uint16(s)) //nolint:gosec // keeps the bits of a signed sample
	}
	return b
}
