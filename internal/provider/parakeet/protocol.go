package parakeet

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
)

const sampleRate = 16000

// The app sends a piece of audio as its number of samples, followed by the
// samples as 16-bit little-endian PCM. The helper answers with messages: one
// byte for the kind, the length of the text, and the text.
const (
	msgReady byte = 'R' // the model is loaded
	msgText  byte = 'T'
	msgError byte = 'E'
)

const maxText = 1 << 20

var errBadMessage = errors.New("unexpected data from the other process")

func writeAudio(w io.Writer, samples []int16) error {
	buf := make([]byte, 0, 4+2*len(samples))
	buf = binary.LittleEndian.AppendUint32(buf, uint32(len(samples))) //nolint:gosec // at most maxPiece
	for _, s := range samples {
		buf = binary.LittleEndian.AppendUint16(buf, uint16(s)) //nolint:gosec // keeps the bits
	}
	_, err := w.Write(buf)
	return err
}

// readAudio returns io.EOF when the app closed the connection.
func readAudio(r io.Reader) ([]float32, error) {
	var head [4]byte
	if _, err := io.ReadFull(r, head[:]); err != nil {
		return nil, err
	}
	n := binary.LittleEndian.Uint32(head[:])
	if n > maxPiece {
		return nil, errBadMessage
	}
	raw := make([]byte, 2*n)
	if _, err := io.ReadFull(r, raw); err != nil {
		return nil, fmt.Errorf("read audio: %w", err)
	}
	samples := make([]float32, n)
	for i := range samples {
		samples[i] = float32(int16(binary.LittleEndian.Uint16(raw[2*i:]))) / 32768 //nolint:gosec // keeps the bits
	}
	return samples, nil
}

func writeMessage(w io.Writer, kind byte, text string) error {
	buf := append(make([]byte, 0, 5+len(text)), kind)
	buf = binary.LittleEndian.AppendUint32(buf, uint32(len(text))) //nolint:gosec // far below 4 GB
	_, err := w.Write(append(buf, text...))
	return err
}

func readMessage(r io.Reader) (kind byte, text string, err error) {
	var head [5]byte
	if _, err := io.ReadFull(r, head[:]); err != nil {
		return 0, "", err
	}
	n := binary.LittleEndian.Uint32(head[1:])
	if n > maxText {
		return 0, "", errBadMessage
	}
	buf := make([]byte, n)
	if _, err := io.ReadFull(r, buf); err != nil {
		return 0, "", err
	}
	return head[0], string(buf), nil
}
