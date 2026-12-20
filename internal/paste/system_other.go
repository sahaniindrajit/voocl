//go:build !windows

package paste

func newSystem() (system, error) { return nil, ErrUnsupported }
