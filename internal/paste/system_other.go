//go:build !windows && !linux

package paste

import (
	"context"
	"log/slog"
)

func newSystem(context.Context, *slog.Logger) (system, error) { return nil, ErrUnsupported }
