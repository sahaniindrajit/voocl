//go:build !cgo

package audio

import "context"

// Play isn't available without cgo.
func Play(context.Context, Clip) error { return ErrUnsupported }
