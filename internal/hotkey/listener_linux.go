package hotkey

import (
	"context"

	"github.com/sahaniindrajit/voocl/internal/portal"
)

// Run watches for shortcuts until ctx is done.
func (l *Listener) Run(ctx context.Context) error {
	if portal.Needed() {
		return l.askDesktop(ctx)
	}
	return l.watchKeyboard(ctx)
}
