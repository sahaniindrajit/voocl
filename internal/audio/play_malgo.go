//go:build cgo

package audio

import (
	"context"
	"fmt"
	"sync"
	"time"

	"github.com/gen2brain/malgo"
)

// Play plays a clip on the default speakers. It returns when the clip is over
// or ctx is done.
func Play(ctx context.Context, clip Clip) error {
	system, err := malgo.InitContext(nil, malgo.ContextConfig{}, nil)
	if err != nil {
		return fmt.Errorf("connect to the sound system: %w", mapError(err))
	}
	defer func() {
		_ = system.Uninit() // the clip was played either way
		system.Free()
	}()
	const period = 10 // milliseconds
	cfg := malgo.DefaultDeviceConfig(malgo.Playback)
	cfg.Playback.Format = malgo.FormatS16
	cfg.Playback.Channels = 1
	cfg.SampleRate = uint32(clip.SampleRate) //nolint:gosec // it's a constant of ours
	cfg.PeriodSizeInMilliseconds = period

	rest := clip.Samples // only used by the callback once the device runs
	over := make(chan struct{})
	var once sync.Once
	speakers, err := malgo.InitDevice(system.Context, cfg, malgo.DeviceCallbacks{
		Data: func(output, _ []byte, _ uint32) {
			n := copy(samplesOf(output), rest) // the rest of output is silent
			rest = rest[n:]
			if len(rest) == 0 {
				once.Do(func() { close(over) })
			}
		},
	})
	if err != nil {
		return fmt.Errorf("open the speakers: %w", mapError(err))
	}
	defer speakers.Uninit()
	if err := speakers.Start(); err != nil {
		return fmt.Errorf("start the speakers: %w", mapError(err))
	}
	select {
	case <-over:
	case <-ctx.Done():
		return nil
	}
	// The last samples are on their way to the speakers. Closing the device now
	// would cut them off.
	const travel = 200 * time.Millisecond
	select {
	case <-time.After(travel):
	case <-ctx.Done():
	}
	return nil
}
