//go:build !linux

package hotkey

import "context"

func gnomeRepeats(context.Context) Repeats { return Repeats{} }
