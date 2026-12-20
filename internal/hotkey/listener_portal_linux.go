package hotkey

import (
	"context"
	"errors"
	"time"

	"github.com/sahaniindrajit/voocl/internal/portal"
)

// desktopAction is an action for the desktop's list of shortcuts.
type desktopAction struct {
	action      Action
	description string
	down, up    Event // up is "" if only the press counts
	shortcuts   func(Bindings) []Shortcut
	// suggested is used if no shortcut of the user works on a desktop, which
	// needs a key besides modifiers.
	suggested Shortcut
}

func desktopActions() []desktopAction {
	none := func(Bindings) []Shortcut { return nil }
	return []desktopAction{
		{ActionPushToTalk, "Dictate while holding", EventPushToTalkDown, EventPushToTalkUp, func(b Bindings) []Shortcut { return b.PushToTalk }, Shortcut{ModAlt | ModShift, 'D'}},
		{ActionHandsFree, "Start and stop hands-free", EventHandsFree, "", func(b Bindings) []Shortcut { return b.HandsFree }, Shortcut{}},
		{ActionEditSelection, "Edit the selected text while holding", EventEditDown, EventEditUp, func(b Bindings) []Shortcut { return b.EditSelection }, Shortcut{}},
		{ActionPasteLast, "Paste the last dictation", EventPasteLast, "", func(b Bindings) []Shortcut { return b.PasteLast }, Shortcut{}},
		{ActionCopyLast, "Copy the last dictation", EventCopyLast, "", func(b Bindings) []Shortcut { return b.CopyLast }, Shortcut{}},
		// Esc belongs to the apps, and a desktop can't lend it for a moment.
		{ActionCancel, "Cancel a dictation", EventCancel, "", none, Shortcut{}},
	}
}

// askDesktop uses the desktop's shortcuts until ctx is done. It connects again
// if the desktop's service restarts.
func (l *Listener) askDesktop(ctx context.Context) error {
	status := DesktopUnasked
	var retry <-chan time.Time
	for first := true; ; first = false {
		if !first || l.desktop.askLater {
			l.setDesktop(Desktop{Status: status}, nil)
			select {
			case <-ctx.Done():
				return nil
			case <-retry:
			case <-l.desktop.ask:
			}
		}
		l.setDesktop(Desktop{Status: DesktopAsking}, nil)
		err := l.useDesktop(ctx)
		if ctx.Err() != nil {
			return nil
		}
		l.log.Warn("the desktop's shortcuts don't work", "error", err)
		retry = nil
		switch {
		case errors.Is(err, portal.ErrDenied):
			status = DesktopDeclined
		case portal.IsMissing(err):
			status = DesktopMissing
		default:
			status, retry = DesktopAsking, time.After(l.desktop.retry)
		}
	}
}

func (l *Listener) setDesktop(d Desktop, configure func(context.Context) error) {
	s := l.desktop
	s.mu.Lock()
	s.current, s.configure = &d, configure
	if d.Status != DesktopAsking && d.Status != DesktopUnasked {
		close(s.answered)
		s.answered = make(chan struct{})
	}
	s.mu.Unlock()
	l.onEvent(EventDesktopChanged)
}

// useDesktop binds the shortcuts and reports events until the desktop ends it.
func (l *Listener) useDesktop(ctx context.Context) error {
	conn, err := portal.Connect(ctx, portal.AppID, l.log)
	if err != nil {
		return err
	}
	defer conn.Close()
	l.mu.Lock()
	bindings := l.matcher.bindings
	l.mu.Unlock()
	shortcuts, err := conn.BindShortcuts(ctx, desktopShortcuts(bindings))
	if err != nil {
		return err
	}
	use := func(triggers map[string]string) {
		d := Desktop{Status: DesktopReady, Shortcuts: map[Action]string{}, Configurable: shortcuts.Configurable()}
		for id, trigger := range triggers {
			if trigger != "" {
				d.Shortcuts[Action(id)] = readable(trigger)
			}
		}
		l.setDesktop(d, shortcuts.Configure)
	}
	use(shortcuts.Triggers())
	actions := map[string]desktopAction{}
	for _, a := range desktopActions() {
		actions[string(a.action)] = a
	}
	defer func() { // a dictation must not go on forever
		for _, a := range actions {
			l.report(a, false)
		}
	}()
	guess := newReleaseGuess(l.desktop.repeats(ctx))
	defer guess.timer.Stop()
	for {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case e, ok := <-shortcuts.Events():
			if !ok {
				return portal.ErrClosed
			}
			if e.Triggers != nil {
				use(e.Triggers)
			} else if a, known := actions[e.ID]; known {
				guess.saw(e.ID, e.Pressed, l.isHeld(a.action))
				l.report(a, e.Pressed)
			}
		case <-guess.timer.C:
			for _, id := range guess.released() {
				l.report(actions[id], false)
			}
		}
	}
}

func (l *Listener) isHeld(a Action) bool {
	l.desktop.mu.Lock()
	defer l.desktop.mu.Unlock()
	return l.desktop.held[a]
}

// report passes a press or release on. Desktops repeat the press while the keys
// are held.
func (l *Listener) report(a desktopAction, pressed bool) {
	s := l.desktop
	s.mu.Lock()
	was := s.held[a.action]
	if pressed {
		s.held[a.action] = true
	} else if was {
		delete(s.held, a.action)
		s.released = time.Now()
	}
	s.mu.Unlock()
	if pressed && !was {
		l.onEvent(a.down)
	}
	if !pressed && was && a.up != "" {
		l.onEvent(a.up)
	}
}

// desktopShortcuts returns the list for the desktop. Voocl's own settings are
// suggestions for it.
func desktopShortcuts(b Bindings) []portal.Shortcut {
	var list []portal.Shortcut
	for _, a := range desktopActions() {
		s := portal.Shortcut{ID: string(a.action), Description: a.description, Trigger: trigger(a.suggested)}
		for _, own := range a.shortcuts(b) {
			if t := trigger(own); t != "" {
				s.Trigger = t
				break
			}
		}
		list = append(list, s)
	}
	return list
}
