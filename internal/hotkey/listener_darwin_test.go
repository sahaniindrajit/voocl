package hotkey

import (
	"context"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/macos"
)

const eventTimeout = 5 * time.Second

// keyboard presses keys as the user would, with the flags of the modifiers it
// holds.
type keyboard struct {
	t     *testing.T
	flags macos.Flags
}

func (k *keyboard) press(codes ...uint16)   { k.send(false, codes) }
func (k *keyboard) release(codes ...uint16) { k.send(true, codes) }

func (k *keyboard) send(up bool, codes []uint16) {
	k.t.Helper()
	for _, code := range codes {
		if m, ok := macModifiers[code]; ok {
			if up {
				k.flags &^= m.flag
			} else {
				k.flags |= m.flag
			}
		}
		if err := macos.SimulateUserKeys(macos.KeyEvent{Code: code, Up: up, Flags: k.flags}); err != nil {
			k.t.Fatal(err)
		}
	}
}

// tap types a key that isn't a modifier.
func (k *keyboard) tap(code uint16) {
	k.t.Helper()
	k.press(code)
	k.release(code)
}

// runListener starts a real event tap and returns a keyboard and the channel
// events arrive on.
func runListener(t *testing.T, b Bindings) (*Listener, *keyboard, <-chan Event) {
	t.Helper()
	if !macos.Trusted() {
		t.Skip("Accessibility isn't allowed")
	}
	events := make(chan Event, 16)
	l, err := New(Options{Bindings: b, OnEvent: func(e Event) { events <- e }})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- l.Run(ctx) }()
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
	k := &keyboard{t: t}
	waitForTap(t, l, k)
	return l, k, events
}

// waitForTap presses Shift until the tap reacts, so tests don't race with its
// installation.
func waitForTap(t *testing.T, l *Listener, k *keyboard) {
	t.Helper()
	deadline := time.Now().Add(eventTimeout)
	for time.Now().Before(deadline) {
		k.press(macos.KeyShift)
		time.Sleep(20 * time.Millisecond)
		l.mu.Lock()
		seen := len(l.matcher.held) > 0
		l.mu.Unlock()
		k.release(macos.KeyShift)
		if seen {
			time.Sleep(20 * time.Millisecond)
			return
		}
	}
	t.Fatal("the tap never saw a key press")
}

func expectEvent(t *testing.T, events <-chan Event, want Event) {
	t.Helper()
	select {
	case got := <-events:
		if got != want {
			t.Fatalf("event = %s, want %s", got, want)
		}
	case <-time.After(eventTimeout):
		t.Fatalf("no event, want %s", want)
	}
}

func expectNoEvent(t *testing.T, events <-chan Event) {
	t.Helper()
	select {
	case e := <-events:
		t.Errorf("extra event %s", e)
	case <-time.After(200 * time.Millisecond):
	}
}

func TestTapReportsKeyPresses(t *testing.T) {
	_, k, events := runListener(t, defaultBindings(t))
	k.press(macos.KeyControl, macos.KeyOption)
	expectEvent(t, events, EventPushToTalkDown)
	// Long enough for the held-key check to run while the keys are down.
	time.Sleep(2*heldCheck + 50*time.Millisecond)
	k.release(macos.KeyOption)
	expectEvent(t, events, EventPushToTalkUp)
	k.release(macos.KeyControl)

	k.press(macos.KeyRightControl, macos.KeyRightOption)
	expectEvent(t, events, EventPushToTalkDown)
	k.tap(macos.KeySpace)
	expectEvent(t, events, EventHandsFree)
	k.release(macos.KeyRightOption, macos.KeyRightControl)
	expectNoEvent(t, events)
}

func TestTapIgnoresRepeats(t *testing.T) {
	_, k, events := runListener(t, defaultBindings(t))
	k.press(macos.KeyControl, macos.KeyOption)
	expectEvent(t, events, EventPushToTalkDown)
	k.press(macos.KeySpace)
	expectEvent(t, events, EventHandsFree)
	// macOS's slowest setting waits about 1.8 seconds before it repeats.
	time.Sleep(1800 * time.Millisecond)
	for range 3 {
		if err := macos.SimulateUserKeys(macos.KeyEvent{Code: macos.KeySpace, Flags: k.flags, Repeat: true}); err != nil {
			t.Fatal(err)
		}
	}
	k.release(macos.KeySpace, macos.KeyOption, macos.KeyControl)
	expectNoEvent(t, events)
}

func TestTapIgnoresVooclInput(t *testing.T) {
	_, k, events := runListener(t, Bindings{PasteLast: mustParse(t, "F9")})
	const f9 = 0x65
	for _, up := range []bool{false, true} {
		if err := macos.SendKeys(macos.KeyEvent{Code: f9, Up: up}); err != nil {
			t.Fatal(err)
		}
	}
	k.tap(f9)
	expectEvent(t, events, EventPasteLast)
	expectNoEvent(t, events)
}

func TestTapCapturesShortcut(t *testing.T) {
	l, k, events := runListener(t, defaultBindings(t))
	wait := startTestCapture(t.Context(), l)
	k.press(macos.KeyControl, macos.KeyCommand)
	k.release(macos.KeyCommand, macos.KeyControl)
	got, err := wait()
	if err != nil || got.String() != "Ctrl+Win" {
		t.Errorf("Capture() = %s, %v, want Ctrl+Win", got, err)
	}
	expectNoEvent(t, events)
}
