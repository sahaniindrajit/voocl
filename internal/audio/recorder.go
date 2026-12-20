package audio

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"slices"
	"sync"
	"sync/atomic"
	"time"
)

// Errors returned when recording can't start.
var (
	ErrNoMicrophone = errors.New("no microphone found")
	ErrBusy         = errors.New("microphone is in use by another app")
	ErrDenied       = errors.New("microphone access denied")
	ErrUnsupported  = errors.New("audio capture isn't available in this build")
)

// Device is a microphone.
type Device struct {
	ID      string
	Name    string
	Default bool
}

// driver opens microphones. The real one wraps miniaudio.
type driver interface {
	devices() ([]Device, error)
	// open starts capturing from the device with the given ID, or the default
	// device when it's empty. onSamples is called on the driver's thread and
	// must copy the samples it keeps. It is never called after close returns.
	open(deviceID string, onSamples func([]int16)) (stream, error)
	close()
}

// stream is a running capture.
type stream interface {
	close()
}

// tail is how long recording continues after Stop. People release the key
// while finishing the last word.
const tail = 80 * time.Millisecond

// initialCapacity holds 30 seconds without growing the buffer.
const initialCapacity = 30 * SampleRate

// RecorderOptions configures a Recorder.
type RecorderOptions struct {
	// DeviceID returns the microphone to use, or "" for the default one. It's
	// read at the start of every recording.
	DeviceID func() string
	// OnFallback is called when the chosen microphone is missing and the
	// default one is used instead. Optional.
	OnFallback func()
	// Logger is optional. Nil discards logs.
	Logger *slog.Logger
}

// Recorder records from the microphone. Only one recording runs at a time.
type Recorder struct {
	opts   RecorderOptions
	log    *slog.Logger
	driver driver
	tail   time.Duration

	mu      sync.Mutex
	stream  stream
	level   atomic.Uint32 // float32 bits
	samples sampleBuffer
}

// NewRecorder returns a Recorder using the system's microphones.
func NewRecorder(opts RecorderOptions) (*Recorder, error) {
	log := opts.Logger
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	if opts.DeviceID == nil {
		opts.DeviceID = func() string { return "" }
	}
	d, err := newDriver(log)
	if err != nil {
		return nil, fmt.Errorf("new recorder: %w", err)
	}
	return &Recorder{opts: opts, log: log, driver: d, tail: tail}, nil
}

// Devices lists the microphones.
func (r *Recorder) Devices() ([]Device, error) {
	d, err := r.driver.devices()
	if err != nil {
		return nil, fmt.Errorf("list microphones: %w", err)
	}
	return d, nil
}

// Start begins recording.
func (r *Recorder) Start(ctx context.Context) error {
	if err := ctx.Err(); err != nil {
		return fmt.Errorf("start microphone: %w", err)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.stream != nil {
		return errors.New("start microphone: already recording")
	}
	r.samples.reset(initialCapacity)
	st, err := r.open(r.opts.DeviceID())
	if err != nil {
		return fmt.Errorf("start microphone: %w", err)
	}
	r.stream = st
	return nil
}

// open opens the chosen device, falling back to the default one if it's gone.
func (r *Recorder) open(id string) (stream, error) {
	st, err := r.driver.open(id, r.onSamples)
	if err == nil || id == "" || !errors.Is(err, ErrNoMicrophone) {
		return st, err
	}
	st, err = r.driver.open("", r.onSamples)
	if err != nil {
		return nil, err
	}
	r.log.Warn("chosen microphone is missing, using the default one")
	if r.opts.OnFallback != nil {
		r.opts.OnFallback()
	}
	return st, nil
}

// Stop ends the recording and returns it.
func (r *Recorder) Stop(ctx context.Context) (Clip, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.stream == nil {
		return Clip{}, errors.New("stop microphone: not recording")
	}
	if r.tail > 0 {
		select {
		case <-time.After(r.tail):
		case <-ctx.Done():
		}
	}
	r.stream.close()
	r.stream = nil
	r.level.Store(0)
	return Clip{Samples: r.samples.take(), SampleRate: SampleRate}, nil
}

// Recorded returns a copy of the running recording from the given sample on,
// and false when not recording.
func (r *Recorder) Recorded(from int) ([]int16, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.stream == nil {
		return nil, false
	}
	return r.samples.from(from), true
}

// Level returns the current loudness from 0 to 1, or 0 when not recording.
func (r *Recorder) Level() float32 {
	return math.Float32frombits(r.level.Load())
}

// Close stops any recording and releases the sound system.
func (r *Recorder) Close() {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.stream != nil {
		r.stream.close()
		r.stream = nil
	}
	r.driver.close()
}

func (r *Recorder) onSamples(s []int16) {
	r.samples.append(s)
	r.level.Store(math.Float32bits(loudness(s)))
}

// loudness maps the RMS of samples to 0–1 on a logarithmic scale, so normal
// speech fills most of the range: -55 dBFS is 0 and -10 dBFS is 1.
func loudness(samples []int16) float32 {
	const floor, ceiling = -55.0, -10.0
	if len(samples) == 0 {
		return 0
	}
	var sum float64
	for _, s := range samples {
		v := float64(s) / math.MaxInt16
		sum += v * v
	}
	rms := math.Sqrt(sum / float64(len(samples)))
	if rms == 0 {
		return 0
	}
	db := 20 * math.Log10(rms)
	return float32(min(max((db-floor)/(ceiling-floor), 0), 1))
}

// sampleBuffer collects samples from the driver's thread.
type sampleBuffer struct {
	mu   sync.Mutex
	data []int16
}

func (b *sampleBuffer) reset(capacity int) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.data = make([]int16, 0, capacity)
}

func (b *sampleBuffer) append(s []int16) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.data = append(b.data, s...)
}

func (b *sampleBuffer) from(i int) []int16 {
	b.mu.Lock()
	defer b.mu.Unlock()
	return slices.Clone(b.data[min(i, len(b.data)):])
}

func (b *sampleBuffer) take() []int16 {
	b.mu.Lock()
	defer b.mu.Unlock()
	data := b.data
	b.data = nil
	return data
}
