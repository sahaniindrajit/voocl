package engine

import (
	"context"
	"fmt"

	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/paste"
)

// DesktopAccess is what the user's desktop lets Voocl do, where the desktop
// decides about that.
type DesktopAccess struct {
	Shortcuts hotkey.Desktop
	Pasting   paste.Permission
}

// DesktopAccess returns what the desktop allows, or nil where Voocl doesn't
// have to ask.
func (e *Engine) DesktopAccess() *DesktopAccess {
	d := e.parts.hotkeys.Desktop()
	if d == nil {
		return nil
	}
	return &DesktopAccess{*d, e.parts.paster.Permission()}
}

// AskDesktop makes the desktop ask the user for everything that's missing. It
// returns when they have answered. DesktopAccess has the answers.
func (e *Engine) AskDesktop(ctx context.Context) error {
	return e.askDesktop(ctx, e.parts.paster.AskPermission)
}

// askDesktop asks one question after the other.
func (e *Engine) askDesktop(ctx context.Context, forPasting func(context.Context) error) error {
	if err := e.parts.hotkeys.AskDesktop(ctx); err != nil {
		return fmt.Errorf("ask for shortcuts: %w", err)
	}
	if err := forPasting(ctx); err != nil {
		return fmt.Errorf("ask for permission to paste: %w", err)
	}
	e.emit(Event{Kind: EventSettings})
	return nil
}

// checkDesktop asks at the start, so that no question comes up in the middle of
// a dictation. During the setup, the setup does it.
func (e *Engine) checkDesktop(ctx context.Context) {
	if e.parts.hotkeys.Desktop() == nil || !e.Settings().OnboardingDone {
		return
	}
	if err := e.askDesktop(ctx, e.parts.paster.CheckPermission); err != nil && ctx.Err() == nil {
		e.log.Warn("check what the desktop allows", "error", err)
	}
}

// ConfigureShortcuts opens the desktop's settings for Voocl's shortcuts.
func (e *Engine) ConfigureShortcuts(ctx context.Context) error {
	return e.parts.hotkeys.Configure(ctx)
}
