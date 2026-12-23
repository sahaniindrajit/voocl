//go:build cgo

package audio

import (
	"bytes"
	"errors"
	"fmt"
	"log/slog"
	"runtime"
	"sync"
	"unsafe"

	"github.com/gen2brain/malgo"
)

// malgoDriver captures audio with miniaudio. The sound system is connected
// on first use, so an idle app doesn't hold it open.
type malgoDriver struct {
	log      *slog.Logger
	defaults defaultSource

	mu  sync.Mutex
	ctx *malgo.AllocatedContext
}

func newDriver(log *slog.Logger) (driver, error) {
	return &malgoDriver{log: log, defaults: systemDefaults{}}, nil
}

// context returns the miniaudio context, creating it if needed. The caller
// must hold mu.
func (d *malgoDriver) context() (*malgo.AllocatedContext, error) {
	if d.ctx != nil {
		return d.ctx, nil
	}
	ctx, err := malgo.InitContext(nil, malgo.ContextConfig{}, nil)
	if err != nil {
		return nil, fmt.Errorf("connect to the sound system: %w", mapError(err))
	}
	d.ctx = ctx
	return ctx, nil
}

func (d *malgoDriver) devices() ([]Device, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	ctx, err := d.context()
	if err != nil {
		return nil, err
	}
	infos, err := ctx.Devices(malgo.Capture)
	if err != nil {
		return nil, mapError(err)
	}
	devices := make([]Device, 0, len(infos))
	for i := range infos {
		if isLoopback(infos[i].ID) {
			continue
		}
		devices = append(devices, Device{
			ID:      infos[i].ID.String(),
			Name:    infos[i].Name(),
			Default: infos[i].IsDefault != 0,
		})
	}
	return devices, nil
}

// isLoopback reports whether a device records what the speakers play. Linux
// lists those with the microphones.
func isLoopback(id malgo.DeviceID) bool {
	return runtime.GOOS == "linux" && bytes.Contains(id[:], []byte(".monitor\x00"))
}

func (d *malgoDriver) open(deviceID string, onSamples func([]int16)) (stream, error) {
	d.mu.Lock()
	defer d.mu.Unlock()
	ctx, err := d.context()
	if err != nil {
		return nil, err
	}
	if deviceID != "" {
		id, err := malgo.ParseDeviceID(deviceID)
		if err != nil {
			return nil, fmt.Errorf("%w: bad device ID: %w", ErrNoMicrophone, err)
		}
		st, err := d.start(ctx, &id, onSamples)
		if err != nil {
			return nil, explainMissing(ctx, deviceID, err)
		}
		return st, nil
	}
	if id, ok := d.systemDefault(ctx); ok {
		st, err := d.start(ctx, &id, onSamples)
		if err == nil {
			return st, nil
		}
		d.log.Warn("open the default microphone, trying miniaudio's default", "err", err)
	}
	st, err := d.start(ctx, nil, onSamples)
	if err != nil {
		return nil, explainMissing(ctx, "", err)
	}
	return st, nil
}

// systemDefault finds the microphone the system prefers. ok is false if
// miniaudio's own default is the right one.
func (d *malgoDriver) systemDefault(ctx *malgo.AllocatedContext) (id malgo.DeviceID, ok bool) {
	var infos []malgo.DeviceInfo
	e, ok, err := chooseDefault(d.defaults, func() ([]endpoint, error) {
		var err error
		infos, err = ctx.Devices(malgo.Capture)
		if err != nil {
			return nil, mapError(err)
		}
		endpoints := make([]endpoint, len(infos))
		for i := range infos {
			endpoints[i] = endpoint{key: wideString(infos[i].ID[:]), name: infos[i].Name(), index: i}
		}
		return endpoints, nil
	})
	if err != nil {
		d.log.Warn("find the default microphone", "err", err)
		return id, false
	}
	if !ok {
		return id, false
	}
	d.log.Info("using the default microphone", "name", e.name)
	return infos[e.index].ID, true
}

// start opens a device and starts capturing. A nil id is miniaudio's
// default device.
func (d *malgoDriver) start(ctx *malgo.AllocatedContext, id *malgo.DeviceID, onSamples func([]int16)) (stream, error) {
	cfg := malgo.DefaultDeviceConfig(malgo.Capture)
	cfg.Capture.Format = malgo.FormatS16
	cfg.Capture.Channels = 1
	cfg.SampleRate = SampleRate
	cfg.PeriodSizeInMilliseconds = 20

	var pin runtime.Pinner
	defer pin.Unpin()
	if id != nil {
		pin.Pin(id)
		cfg.Capture.DeviceID = unsafe.Pointer(id) //nolint:gosec // pinned until the device is open, which copies it
	}

	dev, err := malgo.InitDevice(ctx.Context, cfg, malgo.DeviceCallbacks{
		Data: func(_, input []byte, _ uint32) { onSamples(samplesOf(input)) },
		Stop: func() { d.log.Debug("microphone stopped") },
	})
	if err != nil {
		return nil, mapError(err)
	}
	if err := dev.Start(); err != nil {
		dev.Uninit()
		return nil, mapError(err)
	}
	return malgoStream{dev}, nil
}

// explainMissing turns err into ErrNoMicrophone if the device isn't there.
// Windows reports a missing device as an unknown error.
func explainMissing(ctx *malgo.AllocatedContext, deviceID string, err error) error {
	if errors.Is(err, ErrBusy) || errors.Is(err, ErrDenied) || errors.Is(err, ErrNoMicrophone) {
		return err
	}
	infos, listErr := ctx.Devices(malgo.Capture)
	if listErr != nil {
		return err
	}
	for i := range infos {
		if deviceID == "" || infos[i].ID.String() == deviceID {
			return err
		}
	}
	return fmt.Errorf("%w: %w", ErrNoMicrophone, err)
}

func (d *malgoDriver) close() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.ctx == nil {
		return
	}
	if err := d.ctx.Uninit(); err != nil {
		d.log.Warn("disconnect from the sound system", "err", err)
	}
	d.ctx.Free()
	d.ctx = nil
}

type malgoStream struct{ dev *malgo.Device }

// close stops the device and waits for its last callback.
func (s malgoStream) close() { s.dev.Uninit() }

// samplesOf views little-endian 16-bit PCM bytes as samples without copying.
func samplesOf(b []byte) []int16 {
	if len(b) < bytesPerSample {
		return nil
	}
	return unsafe.Slice((*int16)(unsafe.Pointer(&b[0])), len(b)/bytesPerSample) //nolint:gosec // miniaudio aligns its buffers
}

// mapError turns miniaudio errors into this package's errors, keeping the
// original for the log.
func mapError(err error) error {
	kinds := []struct {
		kind  error
		cause []error
	}{
		{ErrNoMicrophone, []error{malgo.ErrNoDevice, malgo.ErrDoesNotExist, malgo.ErrNoBackend, malgo.ErrUnavailable}},
		{ErrBusy, []error{malgo.ErrBusy, malgo.ErrAlreadyInUse, malgo.ErrShareModeNotSupported}},
		{ErrDenied, []error{malgo.ErrAccessDenied}},
	}
	for _, k := range kinds {
		for _, c := range k.cause {
			if errors.Is(err, c) {
				return fmt.Errorf("%w: %w", k.kind, err)
			}
		}
	}
	return err
}
