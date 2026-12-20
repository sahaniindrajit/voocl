//go:build !windows && !linux && !darwin

package overlay

import "context"

// Run isn't implemented on this system.
func (b *Bar) Run(context.Context) error { return ErrUnsupported }
