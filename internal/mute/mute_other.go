//go:build !windows && !linux && !darwin

package mute

func muteSpeakers() (restore func() error, err error) { return nil, ErrUnsupported }
