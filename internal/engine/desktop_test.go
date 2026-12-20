package engine

import (
	"context"
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// startOnDesktop runs an engine where the desktop decides about shortcuts.
func startOnDesktop(t *testing.T, onboardingDone bool) *harness {
	t.Helper()
	return start(t, func(h *harness) {
		h.sys.desktop = &hotkey.Desktop{Status: hotkey.DesktopReady, Shortcuts: map[hotkey.Action]string{hotkey.ActionPushToTalk: "Shift+Alt+D"}}
		h.sys.permission = paste.PermissionUnasked
		if err := h.UpdateSettings(t.Context(), func(st *settings.Settings) { st.OnboardingDone = onboardingDone }); err != nil {
			t.Fatal(err)
		}
	})
}

func (h *harness) asked() []string {
	h.sys.mu.Lock()
	defer h.sys.mu.Unlock()
	return slices.Clone(h.sys.asked)
}

func TestDesktopIsAskedInTurn(t *testing.T) {
	h := startOnDesktop(t, false)
	if got := h.DesktopAccess(); got == nil || got.Pasting != paste.PermissionUnasked || got.Shortcuts.Shortcuts[hotkey.ActionPushToTalk] != "Shift+Alt+D" {
		t.Errorf("DesktopAccess() = %+v", got)
	}
	if err := h.AskDesktop(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := h.ConfigureShortcuts(t.Context()); err != nil {
		t.Fatal(err)
	}
	// Nothing but the setup asked before it's done.
	if got := h.asked(); !slices.Equal(got, []string{"shortcuts", "paste", "configure"}) {
		t.Errorf("asked %q", got)
	}
	if got := h.DesktopAccess().Pasting; got != paste.PermissionGranted {
		t.Errorf("permission = %q after asking", got)
	}

	h.sys.with(func() { h.sys.askErr = context.DeadlineExceeded })
	if err := h.AskDesktop(t.Context()); !errors.Is(err, context.DeadlineExceeded) {
		t.Errorf("AskDesktop() = %v", err)
	}
}

func TestDesktopIsCheckedAtStart(t *testing.T) {
	h := startOnDesktop(t, true)
	for end := time.Now().Add(10 * time.Second); !slices.Equal(h.asked(), []string{"shortcuts", "check"}); time.Sleep(time.Millisecond) {
		if time.Now().After(end) {
			t.Fatalf("asked %q at the start", h.asked())
		}
	}
}

func TestNoDesktopToAsk(t *testing.T) {
	h := start(t, nil)
	if got := h.DesktopAccess(); got != nil {
		t.Errorf("DesktopAccess() = %+v, want nil", got)
	}
}

func TestChangedDesktopShortcutsReachTheWindow(t *testing.T) {
	h := startOnDesktop(t, false)
	for len(h.events) > 0 {
		<-h.events
	}
	h.onHotkey(hotkey.EventDesktopChanged)
	if e := <-h.events; e.Kind != EventSettings {
		t.Errorf("event = %v, want %v", e.Kind, EventSettings)
	}
}

func TestAccessibility(t *testing.T) {
	h := start(t, nil)
	if got := h.Accessibility(); got != paste.PermissionNone {
		t.Errorf("Accessibility() = %q where nothing is asked", got)
	}

	// macOS: Voocl manages the shortcuts, but one permission covers them and
	// pressing keys.
	h = start(t, func(h *harness) { h.sys.permission = paste.PermissionUnasked })
	if got := h.Accessibility(); got != paste.PermissionUnasked {
		t.Errorf("Accessibility() = %q, want unasked", got)
	}
	for len(h.events) > 0 {
		<-h.events
	}
	if err := h.AskAccessibility(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got := h.Accessibility(); got != paste.PermissionGranted {
		t.Errorf("Accessibility() = %q after asking", got)
	}
	if e := <-h.events; e.Kind != EventSettings {
		t.Errorf("event = %v, want %v", e.Kind, EventSettings)
	}

	// Where the desktop decides, DesktopAccess has the permission.
	if got := startOnDesktop(t, false).Accessibility(); got != paste.PermissionNone {
		t.Errorf("Accessibility() = %q on a desktop that asks", got)
	}
}
