//go:build !windows

package audio

// systemDefaults leaves the choice to miniaudio, which follows the system's
// default microphone on Linux and macOS.
type systemDefaults struct{}

func (systemDefaults) preferred() ([]string, error) { return nil, nil }
