package paste

import (
	"context"
	"time"
)

// focusWait is how long another window may take to get the focus.
const focusWait = 500 * time.Millisecond

// FocusLastApp switches to the app the user worked with before they opened
// Voocl's window or tray menu, so text can be pasted there. It returns false
// if there's none; then Paste copies the text instead.
func (p *Paster) FocusLastApp(ctx context.Context) bool {
	if !p.sys.focusLastApp() {
		p.log.Info("no app to switch to")
		return false
	}
	const step = 20 * time.Millisecond
	for range focusWait / step {
		if ok, _ := p.sys.canPaste(); ok {
			return true
		}
		if p.sleep(ctx, step) != nil {
			return false
		}
	}
	return false
}
