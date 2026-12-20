//go:build !windows

package sound

import (
	"context"
	"sync"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
)

// maxPlayTime ends a tone that the sound system never finishes. Tones are
// shorter than 200 ms.
const maxPlayTime = 2 * time.Second

type playable = audio.Clip

func prepare(c audio.Clip) playable { return c }

// output plays one tone at a time. The sound system is only connected
// meanwhile, so an idle app doesn't keep the speakers awake.
type output struct {
	mu   sync.Mutex
	stop context.CancelFunc // of the last tone, nil before the first one
}

func (o *output) play(tone playable) {
	o.mu.Lock()
	defer o.mu.Unlock()
	if o.stop != nil {
		o.stop()
	}
	ctx, stop := context.WithTimeout(context.Background(), maxPlayTime)
	o.stop = stop
	go func() {
		defer stop()
		_ = audio.Play(ctx, tone) // only a nicety
	}()
}
