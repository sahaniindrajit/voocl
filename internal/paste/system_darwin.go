package paste

/*
#cgo CFLAGS: -x objective-c
#cgo LDFLAGS: -framework AppKit
#include <stdlib.h>
#include "pasteboard_darwin.h"
*/
import "C"

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/sahaniindrajit/voocl/internal/macos"
)

// trustWait is how long AskPermission waits for the user to switch on
// Accessibility in System Settings.
const trustWait = 3 * time.Minute

// macSystem implements system with AppKit and Quartz. The Accessibility
// permission lets it press keys, and macOS asks for it once.
type macSystem struct {
	clipboard pasteboard
	// pasteKey and copyKey are the keys found last time, for when the
	// keyboard layout can't be read.
	pasteKey, copyKey uint16
}

func newSystem(context.Context, Options) (system, error) {
	return &macSystem{pasteKey: macos.KeyV, copyKey: macos.KeyC}, nil
}

// canPaste checks that Voocl may press keys and that another app is in front.
func (s *macSystem) canPaste() (ok bool, reason string) {
	if !macos.Trusted() {
		return false, "Accessibility isn't allowed"
	}
	app, ok := macos.Frontmost()
	switch {
	case !ok:
		return false, "no app is in front"
	case app.IsSelf():
		return false, "Voocl is in front"
	}
	return true, ""
}

func (s *macSystem) save(ctx context.Context) (snapshot, error) { return s.clipboard.save(ctx) }
func (s *macSystem) text(context.Context) (string, error)       { return s.clipboard.text() }
func (s *macSystem) sequence() uint32                           { return s.clipboard.sequence() }
func (s *macSystem) close(context.Context)                      {}
func (s *macSystem) modifiersHeld() bool                        { return macos.ModifiersHeld() }
func (s *macSystem) restore(_ context.Context, saved snapshot) error {
	items, ok := saved.([]pasteboardItem)
	if !ok {
		return errors.New("restore clipboard: not a macOS snapshot")
	}
	return s.clipboard.restore(items)
}

func (s *macSystem) setText(_ context.Context, text string, temporary bool) error {
	return s.clipboard.setText(text, temporary)
}

// releaseModifiers has nothing to do: the keys Voocl presses carry their own
// modifiers, whatever the user holds.
func (s *macSystem) releaseModifiers() error { return nil }

func (s *macSystem) sendPaste() error {
	s.pasteKey = macos.KeyFor('v', s.pasteKey)
	return pressWithCommand(s.pasteKey)
}

func (s *macSystem) sendCopy() error {
	s.copyKey = macos.KeyFor('c', s.copyKey)
	return pressWithCommand(s.copyKey)
}

func (s *macSystem) sendEnter() error {
	return macos.SendKeys(macos.KeyEvent{Code: macos.KeyReturn}, macos.KeyEvent{Code: macos.KeyReturn, Up: true})
}

// pressWithCommand presses Command and a key.
func pressWithCommand(key uint16) error {
	return macos.SendKeys(
		macos.KeyEvent{Code: macos.KeyCommand, Flags: macos.FlagCommand},
		macos.KeyEvent{Code: key, Flags: macos.FlagCommand},
		macos.KeyEvent{Code: key, Up: true, Flags: macos.FlagCommand},
		macos.KeyEvent{Code: macos.KeyCommand, Up: true},
	)
}

// focusLastApp brings the app with the front window to the front, other than
// Voocl.
func (s *macSystem) focusLastApp() bool {
	for _, app := range macos.WindowApps() {
		if !app.IsSelf() {
			return macos.Activate(app.PID)
		}
	}
	return false
}

// permission is granted once the user has switched on Accessibility. macOS
// doesn't tell whether they said no.
func (s *macSystem) permission() Permission {
	if macos.Trusted() {
		return PermissionGranted
	}
	return PermissionUnasked
}

// ask opens System Settings on the Accessibility list and waits until the
// user has switched Voocl on there. The first time, macOS also shows its own
// question, which adds Voocl to the list. Only fresh asks: at the start
// System Settings would open every time.
func (s *macSystem) ask(ctx context.Context, fresh bool) error {
	if !fresh || macos.AskTrust() {
		return nil
	}
	if err := macos.OpenAccessibilitySettings(ctx); err != nil {
		return fmt.Errorf("ask for Accessibility: %w", err)
	}
	ctx, cancel := context.WithTimeout(ctx, trustWait)
	defer cancel()
	ticker := time.NewTicker(200 * time.Millisecond)
	defer ticker.Stop()
	for !macos.Trusted() {
		select {
		case <-ctx.Done():
			return nil // still not allowed, which permission says
		case <-ticker.C:
		}
	}
	return nil
}
