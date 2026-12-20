package hotkey

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

// heldCheck is how often held keys are verified while push-to-talk is active,
// in case their release was missed.
const heldCheck = 250 * time.Millisecond

// grab is a key or mouse button that the server sends to Voocl instead of the
// focused app.
type grab struct {
	code   byte
	mask   uint16
	button bool
}

// watcher is the state of a running Listener.
type watcher struct {
	*Listener
	conn *x11.Conn
	// grabber is a second connection that holds the grabs. The server doesn't
	// report a key to the connection that has grabbed it.
	grabber  *x11.Conn
	keyboard *x11.Keyboard
	grabs    map[grab]bool // value: whether the server agreed
	mouse    bool          // mouse buttons are watched
	captured bool          // the whole keyboard is grabbed
	refused  map[byte]bool // keys that another app has, for the log
}

// watchKeyboard watches the keyboard until ctx is done. The server reports every key to
// everyone who asks. Unlike on Windows, hiding a key from the focused app has
// to be arranged before it's pressed.
func (l *Listener) watchKeyboard(ctx context.Context) error {
	conn, events, closeConn, err := connect(ctx)
	if err != nil {
		return err
	}
	defer closeConn()
	grabber, grabbed, closeGrabber, err := connect(ctx)
	if err != nil {
		return err
	}
	defer closeGrabber()

	w := &watcher{Listener: l, conn: conn, grabber: grabber, grabs: map[grab]bool{}, refused: map[byte]bool{}}
	if w.keyboard, err = conn.Keyboard(); err != nil {
		return err
	}
	if err := conn.WatchInput(false); err != nil {
		return err
	}
	wake := make(chan struct{}, 1)
	l.mu.Lock()
	l.wake = func() {
		select {
		case wake <- struct{}{}:
		default: // it's awake already
		}
	}
	l.mu.Unlock()
	w.update()
	check := time.NewTicker(heldCheck)
	defer check.Stop()
	for {
		select {
		case e, ok := <-events:
			if !ok {
				return errors.New("lost the connection to the X server")
			}
			w.handle(e)
		case _, ok := <-grabbed: // the events are the same ones again
			if !ok {
				return errors.New("lost the connection to the X server")
			}
			continue
		case <-check.C:
			w.checkHeldKeys()
		case <-wake:
		case <-ctx.Done():
			return nil
		}
		w.update()
	}
}

// connect returns a connection, its events, and a function that ends it.
func connect(ctx context.Context) (*x11.Conn, <-chan xgb.Event, func(), error) {
	conn, err := x11.Connect(ctx)
	if err != nil {
		return nil, nil, nil, fmt.Errorf("watch the keyboard: %w", err)
	}
	events := conn.Events()
	return conn, events, func() {
		conn.Close()
		for range events { // what arrived in the meantime
		}
	}, nil
}

func (w *watcher) handle(e xgb.Event) {
	switch e := e.(type) {
	case x11.RawEvent:
		key := buttons[e.Code]
		if !e.Button {
			key = keyOf(e.Code, w.keyboard.Syms(e.Code))
		}
		if key == 0 || !e.Valid() {
			return
		}
		w.mu.Lock()
		r := w.matcher.handle(key, e.Down, time.Now())
		w.mu.Unlock()
		w.apply(r)
	case xproto.MappingNotifyEvent:
		keyboard, err := w.conn.Keyboard()
		if err != nil {
			w.log.Warn("read the new keyboard layout", "err", err)
			return
		}
		w.keyboard = keyboard
	}
}

// apply reports events and sends the mask key: desktops open their menu when
// the Windows key was pressed and released alone, and some apps do so for Alt.
func (w *watcher) apply(r result) {
	for _, ev := range r.events {
		w.onEvent(ev)
	}
	if !r.mask {
		return
	}
	if code, ok := w.keyboard.Spare(); ok {
		if err := w.conn.PressKeys(code); err != nil {
			w.log.Warn("send mask key", "err", err)
		}
	}
}

// checkHeldKeys releases modifiers the matcher thinks are held but the server
// says aren't. That happens when the release went to another session.
func (w *watcher) checkHeldKeys() {
	w.mu.Lock()
	held := w.matcher.heldKeys()
	skip := !w.matcher.talking || w.matcher.capture != nil
	w.mu.Unlock()
	if skip || len(held) == 0 {
		return
	}
	down, err := w.conn.KeysDown()
	if err != nil {
		w.log.Warn("check held keys", "err", err)
		return
	}
	stillDown := map[Key]bool{}
	for _, code := range w.keyboard.Codes() {
		if down(code) {
			stillDown[keyOf(code, w.keyboard.Syms(code))] = true
		}
	}
	var stale []Key
	for _, key := range held {
		if !stillDown[key] {
			stale = append(stale, key)
		}
	}
	w.mu.Lock()
	r := w.matcher.forget(stale, time.Now())
	w.mu.Unlock()
	w.apply(r)
}

// update grabs what the matcher would hide from apps right now, and lets go of
// the rest.
func (w *watcher) update() {
	w.mu.Lock()
	hide, capturing, mouse := w.matcher.toHide(), w.matcher.capture != nil, w.matcher.needsMouse()
	w.mu.Unlock()

	if mouse != w.mouse {
		if err := w.conn.WatchInput(mouse); err != nil {
			w.log.Warn("watch the mouse", "err", err)
		}
		w.mouse = mouse
	}
	w.capture(capturing)
	want := map[grab]bool{}
	for _, s := range hide {
		for _, g := range w.grabsFor(s) {
			want[g] = true
		}
	}
	if maps.EqualFunc(want, w.grabs, func(bool, bool) bool { return true }) {
		return
	}
	for g, agreed := range w.grabs {
		if !want[g] {
			if agreed {
				w.release(g)
			}
			delete(w.grabs, g)
		}
	}
	for g := range want {
		if _, ok := w.grabs[g]; !ok {
			w.grabs[g] = w.take(g)
		}
	}
}

// grabsFor returns the keys of a shortcut. Num Lock and Caps Lock count as
// modifiers for the server, so each combination with them is one more.
func (w *watcher) grabsFor(s Shortcut) []grab {
	var grabs []grab
	add := func(code byte, button bool) {
		for _, locks := range []uint16{0, xproto.ModMaskLock, xproto.ModMask2, xproto.ModMaskLock | xproto.ModMask2} {
			grabs = append(grabs, grab{code, maskOf(s.Mods) | locks, button})
		}
	}
	if s.Key.IsMouse() {
		for number, key := range buttons {
			if key == s.Key {
				add(number, true)
			}
		}
		return grabs
	}
	for _, code := range w.keyboard.Codes() {
		if keyOf(code, w.keyboard.Syms(code)) == s.Key {
			add(code, false)
		}
	}
	return grabs
}

// take asks the server for a key. It refuses if another app has it already,
// usually the desktop. Then both react to it.
func (w *watcher) take(g grab) bool {
	const async = xproto.GrabModeAsync
	var err error
	if g.button {
		err = xproto.GrabButtonChecked(w.grabber.Conn, false, w.grabber.Root, xproto.EventMaskButtonPress, async, async, 0, 0, g.code, g.mask).Check()
	} else {
		err = xproto.GrabKeyChecked(w.grabber.Conn, false, w.grabber.Root, g.mask, xproto.Keycode(g.code), async, async).Check()
	}
	if err != nil && !w.refused[g.code] {
		w.refused[g.code] = true
		w.log.Info("another app uses this shortcut too", "code", g.code, "modifiers", g.mask, "button", g.button)
	}
	return err == nil
}

func (w *watcher) release(g grab) {
	var err error
	if g.button {
		err = xproto.UngrabButtonChecked(w.grabber.Conn, g.code, w.grabber.Root, g.mask).Check()
	} else {
		err = xproto.UngrabKeyChecked(w.grabber.Conn, xproto.Keycode(g.code), w.grabber.Root, g.mask).Check()
	}
	if err != nil {
		w.log.Warn("give a key back", "err", err)
	}
}

// capture hides the whole keyboard from apps while the user chooses a
// shortcut.
func (w *watcher) capture(on bool) {
	if on == w.captured {
		return
	}
	w.captured = on
	if !on {
		if err := xproto.UngrabKeyboardChecked(w.grabber.Conn, 0).Check(); err != nil {
			w.log.Warn("give the keyboard back", "err", err)
		}
		return
	}
	const async = xproto.GrabModeAsync
	reply, err := xproto.GrabKeyboard(w.grabber.Conn, false, w.grabber.Root, 0, async, async).Reply()
	if err != nil || reply.Status != xproto.GrabStatusSuccess {
		w.log.Info("can't hide keys while choosing a shortcut", "err", err)
	}
}

// toHide returns the key presses that handle would hide from apps right now.
// It's for systems where that has to be arranged before a key is pressed.
func (m *matcher) toHide() []Shortcut {
	shortcuts := slices.DeleteFunc(m.bindings.all(), func(s Shortcut) bool { return s.Key == 0 })
	if m.sessionActive {
		shortcuts = append(shortcuts, Shortcut{Key: KeyEscape})
	}
	if m.talking {
		shortcuts = append(shortcuts, Shortcut{m.talkWith.Mods, KeyEscape}, Shortcut{m.talkWith.Mods, KeySpace})
	}
	return shortcuts
}
