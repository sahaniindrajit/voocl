package hotkey

import (
	"slices"
	"time"
)

// Event is something the user asked for with a shortcut.
type Event string

// Events reported by the Listener.
const (
	EventPushToTalkDown Event = "push-to-talk-down"
	EventPushToTalkUp   Event = "push-to-talk-up"
	// EventEditDown and EventEditUp are like push-to-talk, to say how to edit
	// the selected text.
	EventEditDown Event = "edit-down"
	EventEditUp   Event = "edit-up"
	// EventLock is Space pressed while holding push-to-talk.
	EventLock      Event = "lock"
	EventHandsFree Event = "hands-free"
	EventPasteLast Event = "paste-last"
	EventCopyLast  Event = "copy-last"
	// EventCancel is Esc during a dictation, or another key pressed right
	// after push-to-talk, which means the user wanted a different shortcut
	// (such as Ctrl+Alt+T in another app).
	EventCancel Event = "cancel"
	// EventDesktopChanged means that Listener.Desktop returns something new.
	EventDesktopChanged Event = "desktop-changed"
)

const (
	// abortWindow is how long after push-to-talk another key still counts as
	// a different shortcut rather than a stray key press.
	abortWindow = 500 * time.Millisecond
	// repeatWindow is the longest gap between two key-down events of a held
	// key. Windows waits at most a second before repeating.
	repeatWindow = 1200 * time.Millisecond
)

// Bindings maps actions to shortcuts. An action can have several.
type Bindings struct {
	PushToTalk    []Shortcut
	HandsFree     []Shortcut
	PasteLast     []Shortcut
	CopyLast      []Shortcut
	EditSelection []Shortcut
}

// result says what to do with a key event.
type result struct {
	events []Event
	// swallow hides the key from the focused app.
	swallow bool
	// mask asks for a dummy key press, so releasing Alt or Win doesn't open a
	// menu.
	mask bool
}

func (r *result) emit(e Event) { r.events = append(r.events, e) }

// all returns the shortcuts of every action.
func (b Bindings) all() []Shortcut {
	return slices.Concat(b.PushToTalk, b.HandsFree, b.PasteLast, b.CopyLast, b.EditSelection)
}

// matcher decides what key events mean. It isn't safe for concurrent use.
type matcher struct {
	bindings      Bindings
	sessionActive bool

	mods    Modifiers         // logical modifiers currently held
	held    map[Key]Modifiers // physical modifier keys currently held
	swallow map[Key]time.Time // keys hidden from apps until released, with their last key-down

	talking     bool // a push-to-talk or edit shortcut is held
	talkWith    Shortcut
	talkUp      Event // reported when it's released
	talkStarted time.Time

	capture *capture
}

func newMatcher(b Bindings) *matcher {
	return &matcher{bindings: b, held: map[Key]Modifiers{}, swallow: map[Key]time.Time{}}
}

// modifierKeys maps virtual-key codes to modifiers.
var modifierKeys = map[Key]Modifiers{
	0x10: ModShift, 0xA0: ModShift, 0xA1: ModShift,
	0x11: ModCtrl, 0xA2: ModCtrl, 0xA3: ModCtrl,
	0x12: ModAlt, 0xA4: ModAlt, 0xA5: ModAlt,
	0x5B: ModWin, 0x5C: ModWin,
}

// needsMouse reports whether mouse buttons matter right now: for a shortcut,
// while the user chooses one, or because an app must not see a button's
// release.
func (m *matcher) needsMouse() bool {
	if m.capture != nil {
		return true
	}
	if slices.ContainsFunc(m.bindings.all(), func(s Shortcut) bool { return s.Key.IsMouse() }) {
		return true
	}
	for key := range m.swallow {
		if key.IsMouse() {
			return true
		}
	}
	return false
}

// handle processes one key event. Mouse buttons are keys too.
func (m *matcher) handle(key Key, down bool, now time.Time) result {
	if m.capture != nil {
		return m.handleCapture(key, down)
	}
	if mod, ok := modifierKeys[key]; ok {
		return m.handleModifier(key, mod, down, now)
	}
	if down {
		return m.handleKeyDown(key, now)
	}
	return m.handleKeyUp(key)
}

// handleRepeat handles a key-down that the keyboard repeats while the key is
// held. It's hidden from apps if the first press was, and changes nothing
// else. Only macOS marks repeats; elsewhere repeatWindow tells them apart.
func (m *matcher) handleRepeat(key Key, now time.Time) result {
	if m.capture != nil {
		return result{swallow: true}
	}
	_, ok := m.swallow[key]
	if ok {
		m.swallow[key] = now
	}
	return result{swallow: ok}
}

func (m *matcher) handleModifier(key Key, mod Modifiers, down bool, now time.Time) result {
	var r result
	_, wasHeld := m.held[key]
	if down {
		m.held[key] = mod
	} else {
		delete(m.held, key)
	}
	m.updateMods()

	switch {
	case m.talking && m.mods&m.talkWith.Mods != m.talkWith.Mods:
		m.talking = false
		r.emit(m.talkUp)
	case down && !wasHeld:
		pressed := Shortcut{Mods: m.mods}
		if m.talking && m.talkWith.Key == 0 && m.talkWith != pressed {
			m.abortTalk(&r, now)
		}
		if !m.talking {
			m.startTalk(&r, pressed, now)
		}
	}
	return r
}

func (m *matcher) handleKeyDown(key Key, now time.Time) result {
	var r result
	if last, ok := m.swallow[key]; ok && now.Sub(last) < repeatWindow {
		m.swallow[key] = now
		r.swallow = true
		return r
	}
	delete(m.swallow, key)

	pressed := Shortcut{Mods: m.mods, Key: key}
	switch {
	case key == KeyEscape && m.sessionActive && (m.mods == 0 || m.talking && m.mods == m.talkWith.Mods):
		r.emit(EventCancel)
	case slices.Contains(m.bindings.HandsFree, pressed):
		r.emit(EventHandsFree)
		m.talking = false
	case m.talking && key == KeySpace && m.mods == m.talkWith.Mods:
		r.emit(EventLock)
		m.talking = false
	case slices.Contains(m.bindings.PushToTalk, pressed), slices.Contains(m.bindings.EditSelection, pressed):
		// The push-to-talk shortcut may be the start of this one.
		if m.talking && m.talkWith.Key == 0 {
			m.abortTalk(&r, now)
		}
		if !m.talking {
			m.startTalk(&r, pressed, now)
		}
	case slices.Contains(m.bindings.PasteLast, pressed):
		r.emit(EventPasteLast)
	case slices.Contains(m.bindings.CopyLast, pressed):
		r.emit(EventCopyLast)
	default:
		if m.talking && m.talkWith.Key == 0 {
			m.abortTalk(&r, now)
		}
		return r
	}
	r.swallow = true
	r.mask = m.mods&(ModAlt|ModWin) != 0
	m.swallow[key] = now
	return r
}

func (m *matcher) handleKeyUp(key Key) result {
	var r result
	if m.talking && m.talkWith.Key == key {
		m.talking = false
		r.emit(m.talkUp)
	}
	if _, ok := m.swallow[key]; ok {
		delete(m.swallow, key)
		r.swallow = true
	}
	return r
}

// startTalk starts the held action that pressed belongs to, if any.
func (m *matcher) startTalk(r *result, pressed Shortcut, now time.Time) {
	switch {
	case slices.Contains(m.bindings.PushToTalk, pressed):
		m.talkUp = EventPushToTalkUp
		r.emit(EventPushToTalkDown)
	case slices.Contains(m.bindings.EditSelection, pressed):
		m.talkUp = EventEditUp
		r.emit(EventEditDown)
	default:
		return
	}
	m.talking = true
	m.talkWith = pressed
	m.talkStarted = now
	r.mask = pressed.Mods&(ModAlt|ModWin) != 0
}

// abortTalk ends push-to-talk when the held modifiers turn out to belong to
// another shortcut. Later key presses are left alone, so bumping a key while
// speaking doesn't lose the dictation.
func (m *matcher) abortTalk(r *result, now time.Time) {
	if now.Sub(m.talkStarted) < abortWindow {
		m.talking = false
		r.emit(EventCancel)
	}
}

func (m *matcher) updateMods() {
	m.mods = 0
	for _, mod := range m.held {
		m.mods |= mod
	}
}

// heldKeys returns the modifier keys the matcher believes are held, so the
// caller can check them against the keyboard. Other keys can't be checked:
// Windows doesn't track keys that were hidden from apps.
func (m *matcher) heldKeys() []Key {
	keys := make([]Key, 0, len(m.held))
	for k := range m.held {
		keys = append(keys, k)
	}
	return keys
}

// forget handles keys whose release was never seen, for example because the
// screen was locked while they were held.
func (m *matcher) forget(keys []Key, now time.Time) result {
	var all result
	for _, k := range keys {
		r := m.handle(k, false, now)
		all.events = append(all.events, r.events...)
	}
	return all
}

// capture records the next shortcut the user presses, for the settings
// screen.
type capture struct {
	best Shortcut
	done func(Shortcut, bool)
	// held is told the modifiers held as they change. Optional.
	held func(Modifiers)
}

// startCapture makes the matcher hide all keys and report the next
// combination to done. ok is false when the user pressed Esc. held, if not
// nil, is told the modifiers held each time they change.
func (m *matcher) startCapture(done func(s Shortcut, ok bool), held func(Modifiers)) {
	m.stopCapture()
	m.talking = false
	m.held = map[Key]Modifiers{}
	m.mods = 0
	m.capture = &capture{done: done, held: held}
}

// stopCapture ends a capture in progress without a result.
func (m *matcher) stopCapture() {
	m.capture = nil
	m.held = map[Key]Modifiers{}
	m.mods = 0
}

func (m *matcher) handleCapture(key Key, down bool) result {
	c := m.capture
	mod, isMod := modifierKeys[key]
	r := result{swallow: true}
	switch {
	case down && isMod:
		before := m.mods
		m.held[key] = mod
		m.updateMods()
		if m.mods.count() >= c.best.Mods.count() {
			c.best = Shortcut{Mods: m.mods}
		}
		if c.held != nil && m.mods != before {
			c.held(m.mods)
		}
	case down && key == KeyEscape && m.mods == 0:
		m.finishCapture(Shortcut{}, false, key)
	case down:
		m.finishCapture(Shortcut{Mods: m.mods, Key: key}, true, key)
	case isMod && m.held[key] != 0:
		// The first release of a modifier ends a modifier-only shortcut.
		delete(m.held, key)
		m.updateMods()
		m.finishCapture(c.best, true, 0)
	default:
		// A release of a key pressed before the capture started: let the app
		// that saw the press see the release too.
		r.swallow = false
	}
	return r
}

// finishCapture reports the result. key is the non-modifier key that ended
// the capture; its release stays hidden.
func (m *matcher) finishCapture(s Shortcut, ok bool, key Key) {
	done := m.capture.done
	m.capture = nil
	if key != 0 {
		m.swallow[key] = time.Time{}
	}
	done(s, ok)
}
