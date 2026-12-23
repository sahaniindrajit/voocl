package engine

import (
	"context"
	"errors"
	"fmt"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// Settings returns the current settings.
func (e *Engine) Settings() settings.Settings { return *e.current.Load() }

// UpdateSettings changes settings, saves them and puts them into effect. If
// they're invalid, nothing changes.
func (e *Engine) UpdateSettings(ctx context.Context, change func(*settings.Settings)) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	st := e.Settings()
	change(&st)
	st.Models = st.Models.WithDefaults()
	if _, err := bindings(st.Shortcuts); err != nil {
		return err
	}
	if err := e.store.Save(ctx, st); err != nil {
		return err
	}
	e.current.Store(&st)
	e.applySettings(st)
	e.emit(Event{Kind: EventSettings})
	return nil
}

// applySettings updates the parts that don't read the settings themselves.
func (e *Engine) applySettings(st settings.Settings) {
	b, err := bindings(st.Shortcuts)
	if err != nil {
		// Only possible with a settings file that was edited by hand.
		e.log.Error("using the default shortcuts", "error", err)
		if b, err = bindings(settings.Default().Shortcuts); err != nil {
			e.log.Error("default shortcuts", "error", err)
		}
	}
	e.parts.hotkeys.SetBindings(b)
	e.parts.bar.SetAlwaysShow(st.AlwaysShowBar)
}

// ShortcutError says what's wrong with a shortcut.
type ShortcutError struct {
	// Action is the setting, such as "pushToTalk".
	Action string
	// SameAs is the other action that uses the same shortcut, if that's the
	// problem.
	SameAs string
	Err    error
}

// Error describes the problem for logs.
func (e *ShortcutError) Error() string {
	if e.SameAs != "" {
		return fmt.Sprintf("shortcut for %s is also used for %s", e.Action, e.SameAs)
	}
	return fmt.Sprintf("shortcut for %s: %v", e.Action, e.Err)
}

// Unwrap returns the cause.
func (e *ShortcutError) Unwrap() error { return e.Err }

func (e *ShortcutError) message() string {
	switch e.SameAs {
	case "":
	case e.Action:
		return "You already have that shortcut here."
	default:
		return "That shortcut is already used for something else in Voocl."
	}
	if errors.Is(e.Err, errRequired) {
		return "Push-to-talk needs a shortcut."
	}
	if errors.Is(e.Err, errNeedsKey) {
		return "Add another key to it, such as a letter or Space."
	}
	return "Use at least two of Ctrl, Alt, Shift and Win, or one of them with another key."
}

var (
	errRequired = errors.New("shortcut is required")
	errNeedsKey = errors.New("shortcut has only modifiers")
)

// bindings parses and checks the shortcuts.
func bindings(s settings.Shortcuts) (hotkey.Bindings, error) {
	var b hotkey.Bindings
	used := map[hotkey.Shortcut]string{}
	for _, a := range []struct {
		name  string
		texts []string
		into  *[]hotkey.Shortcut
		// held actions last while the shortcut is held. Only they can do
		// with modifiers alone: Ctrl+Shift+T must not count as Ctrl+Shift.
		held bool
	}{
		{"pushToTalk", s.PushToTalk, &b.PushToTalk, true},
		{"handsFree", s.HandsFree, &b.HandsFree, false},
		{"pasteLast", s.PasteLast, &b.PasteLast, false},
		{"copyLast", s.CopyLast, &b.CopyLast, false},
		{"editSelection", s.EditSelection, &b.EditSelection, true},
	} {
		for _, text := range a.texts {
			shortcut, err := hotkey.Parse(text)
			if err == nil && shortcut.Key == 0 && !a.held {
				err = errNeedsKey
			}
			if err != nil {
				return b, &ShortcutError{Action: a.name, Err: err}
			}
			if other, taken := used[shortcut]; taken {
				return b, &ShortcutError{Action: a.name, SameAs: other}
			}
			used[shortcut] = a.name
			*a.into = append(*a.into, shortcut)
		}
	}
	if len(b.PushToTalk) == 0 {
		return b, &ShortcutError{Action: "pushToTalk", Err: errRequired}
	}
	return b, nil
}

// CaptureShortcut waits for the user to press a shortcut. usedFor names what
// Windows or a well-known app uses it for, if anything. Meanwhile,
// EventShortcutHeld tells which modifiers are held.
func (e *Engine) CaptureShortcut(ctx context.Context) (shortcut, usedFor string, err error) {
	s, err := e.parts.hotkeys.Capture(ctx, func(mods hotkey.Modifiers) {
		e.emit(Event{Kind: EventShortcutHeld, Held: hotkey.Shortcut{Mods: mods}.String()})
	})
	if errors.Is(err, hotkey.ErrCaptureCanceled) || ctx.Err() != nil {
		return "", "", err
	}
	if err != nil {
		return "", "", &ShortcutError{Action: "captured", Err: err}
	}
	return s.String(), s.UsedFor(), nil
}

// OpenApps returns the apps with a window, to choose a style for.
func (e *Engine) OpenApps() []activeapp.App { return e.parts.openApps() }
