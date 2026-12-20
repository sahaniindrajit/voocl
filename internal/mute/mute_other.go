//go:build !windows

package mute

func muteSpeakers() (restore func() error, err error) { return nil, ErrUnsupported }
