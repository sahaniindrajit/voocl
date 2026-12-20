//go:build !windows && !linux

package hotkey

import "context"

// Run isn't implemented on this system.
func (l *Listener) Run(context.Context) error {
	return ErrUnsupported
}
