//go:build !windows && !linux && !darwin

package paste

import "context"

func newSystem(context.Context, Options) (system, error) { return nil, ErrUnsupported }
