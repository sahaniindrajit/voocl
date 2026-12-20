//go:build !windows && !linux

package paste

import "context"

func newSystem(context.Context, Options) (system, error) { return nil, ErrUnsupported }
