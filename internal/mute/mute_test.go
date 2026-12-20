package mute

import (
	"context"
	"errors"
	"slices"
	"testing"
	"testing/synctest"
	"time"
)

// fake records what happens to the speakers.
type fake struct {
	did   []string
	err   error
	muted bool // by someone else
}

func (f *fake) mute() (func() error, error) {
	if f.err != nil || f.muted {
		return nil, f.err
	}
	f.did = append(f.did, "mute")
	return func() error { f.did = append(f.did, "restore"); return nil }, nil
}

func TestSpeakers(t *testing.T) {
	tests := []struct {
		name string
		fake fake
		do   func(s *Speakers, f *fake)
		want []string
	}{
		{"a dictation", fake{}, func(s *Speakers, f *fake) {
			s.Mute()
			time.Sleep(time.Second)
			s.Restore(func() { f.did = append(f.did, "tone") })
		}, []string{"mute", "restore", "tone"}},
		{"stopped during the tone", fake{}, func(s *Speakers, f *fake) {
			s.Mute()
			time.Sleep(toneTime / 2)
			s.Restore(func() { f.did = append(f.did, "tone") })
			time.Sleep(time.Second)
		}, []string{"tone"}},
		{"quit while recording", fake{}, func(s *Speakers, _ *fake) {
			s.Mute()
			time.Sleep(time.Second)
		}, []string{"mute", "restore"}},
		{"started twice", fake{}, func(s *Speakers, _ *fake) {
			s.Mute()
			time.Sleep(time.Second)
			s.Mute()
			time.Sleep(time.Second)
			s.Restore(nil)
		}, []string{"mute", "restore"}},
		{"muted by the user", fake{muted: true}, func(s *Speakers, _ *fake) {
			s.Mute()
			time.Sleep(time.Second)
			s.Restore(nil)
		}, nil},
		{"muting fails", fake{err: errors.New("no")}, func(s *Speakers, f *fake) {
			s.Mute()
			time.Sleep(time.Second)
			s.Restore(func() { f.did = append(f.did, "tone") })
		}, []string{"tone"}},
		{"only the newest order counts", fake{}, func(s *Speakers, _ *fake) {
			s.Restore(nil)
			s.Mute()
			time.Sleep(time.Second)
		}, []string{"mute", "restore"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				f := &tt.fake
				s := create(f.mute, nil)
				ctx, cancel := context.WithCancel(t.Context())
				done := make(chan struct{})
				go func() { defer close(done); s.Run(ctx) }()
				tt.do(s, f)
				synctest.Wait()
				cancel()
				<-done
				if !slices.Equal(f.did, tt.want) {
					t.Errorf("happened: %q, want %q", f.did, tt.want)
				}
			})
		})
	}
}
