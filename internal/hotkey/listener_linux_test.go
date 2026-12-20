package hotkey

import (
	"context"
	"testing"
	"time"

	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

const eventTimeout = 5 * time.Second

const symNumLock xproto.Keysym = 0xFF7F

// desk is a desktop with a running Listener and a focused window.
type desk struct {
	t      *testing.T
	user   *x11.Conn
	window *x11test.Window
	l      *Listener
	events chan Event
}

func newDesk(t *testing.T, b Bindings) *desk {
	t.Helper()
	d := &desk{t: t, user: x11test.Start(t), events: make(chan Event, 16)}
	d.window = x11test.OpenWindow(t)
	var err error
	d.l, err = New(Options{Bindings: b, OnEvent: func(e Event) { d.events <- e }})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- d.l.Run(ctx) }()
	t.Cleanup(func() {
		cancel()
		select {
		case err := <-done:
			if err != nil {
				t.Errorf("Run() = %v", err)
			}
		case <-time.After(eventTimeout):
			t.Error("Run didn't stop")
		}
	})
	// Tap a key until the listener sees it, so tests don't race with its start.
	for range 250 {
		d.press(x11.SymShiftL)
		time.Sleep(10 * time.Millisecond)
		d.l.mu.Lock()
		seen := len(d.l.matcher.held) > 0
		d.l.mu.Unlock()
		d.release(x11.SymShiftL)
		time.Sleep(10 * time.Millisecond)
		if seen {
			return d
		}
	}
	t.Fatal("the listener never saw a key press")
	return nil
}

func (d *desk) press(syms ...xproto.Keysym)   { d.t.Helper(); x11test.Press(d.t, d.user, syms...) }
func (d *desk) release(syms ...xproto.Keysym) { d.t.Helper(); x11test.Release(d.t, d.user, syms...) }

func (d *desk) expect(want Event) {
	d.t.Helper()
	select {
	case got := <-d.events:
		if got != want {
			d.t.Fatalf("event = %s, want %s", got, want)
		}
	case <-time.After(eventTimeout):
		d.t.Fatalf("no event, want %s", want)
	}
}

// expectKeys types an x and checks which other keys the window saw before it.
func (d *desk) expectKeys(want ...xproto.Keysym) {
	d.t.Helper()
	time.Sleep(50 * time.Millisecond) // let the listener give keys back
	d.press('x')
	d.release('x')
	keyboard, err := d.user.Keyboard()
	if err != nil {
		d.t.Fatal(err)
	}
	var got []xproto.Keysym
	for {
		e := x11test.Next[xproto.KeyPressEvent](d.t, d.window)
		sym := keyboard.Syms(byte(e.Detail))[0]
		if sym == 'x' {
			break
		}
		if sym != x11.SymShiftL && sym != x11.SymControlL && sym != x11.SymAltL && sym != symNumLock && sym != 0 {
			got = append(got, sym)
		}
	}
	if len(got) != len(want) {
		d.t.Fatalf("the app saw %#x, want %#x", got, want)
	}
	for i := range got {
		if got[i] != want[i] {
			d.t.Fatalf("the app saw %#x, want %#x", got, want)
		}
	}
}

func TestListenerPushToTalk(t *testing.T) {
	d := newDesk(t, defaultBindings(t))
	d.press(x11.SymControlL, x11.SymAltL)
	d.expect(EventPushToTalkDown)
	// Long enough for the held-key check to run while the keys are down.
	time.Sleep(2*heldCheck + 50*time.Millisecond)
	d.release(x11.SymAltL)
	d.expect(EventPushToTalkUp)
	d.release(x11.SymControlL)
}

func TestListenerHidesShortcuts(t *testing.T) {
	d := newDesk(t, defaultBindings(t))
	d.press(x11.SymControlL, x11.SymAltL)
	d.expect(EventPushToTalkDown)
	d.press(' ')
	d.expect(EventHandsFree)
	d.release(' ', x11.SymAltL, x11.SymControlL)
	d.expectKeys()

	// Another app's shortcut starts the same way and reaches that app.
	d.press(x11.SymControlL, x11.SymAltL)
	d.expect(EventPushToTalkDown)
	d.press('t')
	d.expect(EventCancel)
	d.release('t', x11.SymAltL, x11.SymControlL)
	d.expectKeys('t')
}

func TestListenerSeesReleaseWhileAnotherKeyIsHidden(t *testing.T) {
	b := defaultBindings(t)
	b.PushToTalk = mustParse(t, "Ctrl+K")
	d := newDesk(t, b)
	d.press(x11.SymControlL, 'k')
	d.expect(EventPushToTalkDown)
	d.release(x11.SymControlL)
	d.expect(EventPushToTalkUp)
	d.release('k')
	d.expectKeys()
}

func TestListenerHidesEscOnlyWhileDictating(t *testing.T) {
	const esc = 0xFF1B
	d := newDesk(t, defaultBindings(t))
	d.press(esc)
	d.release(esc)
	d.expectKeys(esc)
	d.l.SetSessionActive(true)
	time.Sleep(50 * time.Millisecond)
	d.press(esc)
	d.release(esc)
	d.expect(EventCancel)
	d.expectKeys()
	d.l.SetSessionActive(false)
	time.Sleep(50 * time.Millisecond)
	d.press(esc)
	d.release(esc)
	d.expectKeys(esc)
}

func TestListenerWorksWithNumLock(t *testing.T) {
	d := newDesk(t, Bindings{PasteLast: mustParse(t, "Alt+Shift+Z")})
	d.press(symNumLock)
	d.release(symNumLock)
	d.press(x11.SymAltL, x11.SymShiftL, 'z')
	d.expect(EventPasteLast)
	d.release('z', x11.SymShiftL, x11.SymAltL)
	d.expectKeys()
}

func TestListenerMouse(t *testing.T) {
	d := newDesk(t, Bindings{PushToTalk: mustParse(t, "Mouse4")})
	click := func(button byte, down bool) {
		t.Helper()
		if err := d.user.SendButton(button, down); err != nil {
			t.Fatal(err)
		}
	}
	click(8, true)
	d.expect(EventPushToTalkDown)
	click(8, false)
	d.expect(EventPushToTalkUp)
	// The app only sees buttons that aren't shortcuts.
	click(1, true)
	if e := x11test.Next[xproto.ButtonPressEvent](t, d.window); e.Detail != 1 {
		t.Errorf("the app saw button %d", e.Detail)
	}
}

func TestListenerCapturesShortcut(t *testing.T) {
	d := newDesk(t, defaultBindings(t))
	wait := startTestCapture(t.Context(), d.l)
	time.Sleep(50 * time.Millisecond)
	d.press(x11.SymControlL, x11.SymShiftL, 'k')
	d.release('k', x11.SymShiftL, x11.SymControlL)
	if got, err := wait(); err != nil || got.String() != "Ctrl+Shift+K" {
		t.Errorf("Capture() = %v, %v", got, err)
	}
	d.expectKeys()
	d.press(x11.SymControlL, x11.SymAltL)
	d.expect(EventPushToTalkDown)
}

func TestListenerNoticesMissedRelease(t *testing.T) {
	d := newDesk(t, defaultBindings(t))
	// What's left when the release went to another session.
	d.l.mu.Lock()
	d.l.matcher.handle(0xA2, true, time.Now())
	d.l.matcher.handle(0xA4, true, time.Now())
	d.l.mu.Unlock()
	d.expect(EventPushToTalkUp)
}

func TestListenerWithoutServer(t *testing.T) {
	t.Setenv("DISPLAY", "")
	l, err := New(Options{Bindings: defaultBindings(t), OnEvent: func(Event) {}})
	if err != nil {
		t.Fatal(err)
	}
	if err := l.Run(t.Context()); err == nil {
		t.Error("Run() without an X server succeeded")
	}
}

func TestKeyOf(t *testing.T) {
	tests := []struct {
		name string
		code byte
		syms []xproto.Keysym
		want string
	}{
		{"letter", 38, []xproto.Keysym{'a', 'A'}, "A"},
		{"digit", 10, []xproto.Keysym{'1', '!'}, "1"},
		{"French digit", 10, []xproto.Keysym{'&', '1'}, "1"},
		{"German Z", 29, []xproto.Keysym{'z', 'Z'}, "Z"},
		{"Russian letter", 24, []xproto.Keysym{0x6CA, 0x6EA}, "Q"},
		{"punctuation", 47, []xproto.Keysym{';', ':'}, ";"},
		{"function key", 67, []xproto.Keysym{0xFFBE}, "F1"},
		{"numpad", 90, []xproto.Keysym{0xFF9E, 0xFFB0}, "Num0"},
		{"volume key", 123, []xproto.Keysym{0x1008FF13}, ""},
	}
	for _, tt := range tests {
		if got := keyOf(tt.code, tt.syms).String(); got != tt.want {
			t.Errorf("%s: keyOf() = %q, want %q", tt.name, got, tt.want)
		}
	}
	if got := keyOf(108, []xproto.Keysym{0xFE03, 0xFFEA}); got != 0 {
		t.Errorf("AltGr = %#x, want nothing", got)
	}
}
