package mute

import (
	"context"
	"errors"
	"log/slog"
	"time"
)

// ErrUnsupported is returned where muting isn't implemented.
var ErrUnsupported = errors.New("muting isn't supported on this system")

// toneTime lets the start tone finish before the speakers go silent.
const toneTime = 200 * time.Millisecond

// muteFunc silences the speakers and returns what brings the sound back.
// restore is nil if there was nothing to silence.
type muteFunc func() (restore func() error, err error)

// order is what the speakers should do next.
type order struct {
	mute bool
	then func() // called once the sound is back
}

// Speakers mutes and unmutes the default speakers. Create it with New and
// start it with Run. Mute and Restore return right away, but must not be
// called at the same time.
type Speakers struct {
	mute   muteFunc
	log    *slog.Logger
	orders chan order // holds the newest one
}

// New returns Speakers. log is optional. Nil discards logs.
func New(log *slog.Logger) *Speakers { return create(muteSpeakers, log) }

func create(mute muteFunc, log *slog.Logger) *Speakers {
	if log == nil {
		log = slog.New(slog.DiscardHandler)
	}
	return &Speakers{mute: mute, log: log, orders: make(chan order, 1)}
}

// Mute silences the speakers after the start tone.
func (s *Speakers) Mute() { s.send(order{mute: true}) }

// Restore brings the sound back, then calls then.
func (s *Speakers) Restore(then func()) { s.send(order{then: then}) }

// send replaces an order that wasn't started yet.
func (s *Speakers) send(o order) {
	select {
	case <-s.orders:
	default:
	}
	s.orders <- o
}

// Run carries out orders until ctx is done. Then the sound comes back.
func (s *Speakers) Run(ctx context.Context) {
	var restore func() error // nil while nothing is muted
	unmute := func() {
		if restore != nil {
			if err := restore(); err != nil {
				s.log.Error("bring the sound back", "error", err)
			}
			restore = nil
		}
	}
	defer unmute()
	var tone <-chan time.Time // ends when it's time to mute
	for {
		select {
		case o := <-s.orders:
			tone = nil
			if o.mute {
				tone = time.After(toneTime)
				continue
			}
			unmute()
			if o.then != nil {
				o.then()
			}
		case <-tone:
			tone = nil
			if restore != nil {
				continue
			}
			var err error
			if restore, err = s.mute(); err != nil {
				s.log.Warn("mute the speakers", "error", err)
			}
		case <-ctx.Done():
			return
		}
	}
}
