package paste

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

// Errors of Selection.
var (
	ErrNoSelection      = errors.New("no text is selected")
	ErrSelectionTooLong = errors.New("the selected text is too long")
)

const (
	// MaxSelection is how many characters a selection can have.
	MaxSelection = 20000
	// copyWait is how long the app may take to copy the selection. Without
	// one, apps do nothing, which can't be told from a slow app.
	copyWait = time.Second
	copyPoll = 10 * time.Millisecond
)

// Selection returns the text that's selected in the focused app. It lets the
// app copy it, then puts the user's clipboard back.
func (p *Paster) Selection(ctx context.Context) (string, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if ok, reason := p.sys.canPaste(); !ok {
		return "", fmt.Errorf("%w: %s", ErrNoSelection, reason)
	}
	if err := p.waitForRelease(ctx); err != nil {
		return "", fmt.Errorf("copy selection: %w", err)
	}
	// If the last paste's text is still on the clipboard, the user's contents
	// have to come back even if nothing gets copied now.
	restore := p.pending != nil
	saved, hasSaved := p.saveClipboard(ctx)
	// From here on the clipboard may change, so this has to end properly even
	// if the user cancels.
	ctx = context.WithoutCancel(ctx)
	text, copied, err := p.copySelection(ctx)
	if hasSaved && (copied || restore) {
		if err := p.sys.restore(ctx, saved); err != nil {
			p.log.Warn("restore clipboard", "err", err)
		}
	}
	switch {
	case err != nil:
		return "", fmt.Errorf("copy selection: %w", err)
	case strings.TrimSpace(text) == "":
		return "", ErrNoSelection
	case utf8.RuneCountInString(text) > MaxSelection:
		return "", ErrSelectionTooLong
	}
	return strings.ReplaceAll(text, "\r\n", "\n"), nil
}

// copySelection makes the app copy its selection and returns the text. copied
// is whether that changed the clipboard.
func (p *Paster) copySelection(ctx context.Context) (text string, copied bool, err error) {
	before := p.sys.sequence()
	if err := p.sys.sendCopy(); err != nil {
		return "", false, err
	}
	for waited := time.Duration(0); p.sys.sequence() == before; waited += copyPoll {
		if waited >= copyWait {
			return "", false, ErrNoSelection
		}
		if err := p.sleep(ctx, copyPoll); err != nil {
			return "", false, err
		}
	}
	text, err = p.sys.text(ctx)
	return text, true, err
}
