//go:build !cgo

package audio

import "log/slog"

func newDriver(*slog.Logger) (driver, error) {
	return nil, ErrUnsupported
}
