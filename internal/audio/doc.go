// Package audio captures the microphone and holds recordings.
//
// Audio is 16 kHz, mono, 16-bit PCM and is kept in memory only. It is never
// written to disk or logged.
//
// Recorder contains the recording logic and talks to the sound system through
// a small driver interface. The real driver uses miniaudio (malgo), which
// needs cgo; builds without cgo return ErrUnsupported.
package audio
