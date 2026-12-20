package hotkey

import (
	"context"
	"log/slog"
	"strings"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/win32"
	"github.com/sahaniindrajit/voocl/internal/win32/wintest"
)

const eventTimeout = 5 * time.Second

// runListener starts a real hook and returns a function that presses keys as
// the user would, and the channel events arrive on.
func runListener(t *testing.T, b Bindings) (*Listener, <-chan Event) {
	t.Helper()
	wintest.LockDesktop(t)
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
	waitForHook(t, l)
	return l, events
}

// waitForHook taps a key until the hook reacts, so tests don't race with its
// installation.
func waitForHook(t *testing.T, l *Listener) {
	t.Helper()
	deadline := time.Now().Add(eventTimeout)
	for time.Now().Before(deadline) {
		press(t, win32.KeyEvent{VK: win32.VKLShift})
		time.Sleep(20 * time.Millisecond)
		l.mu.Lock()
		seen := len(l.matcher.held) > 0
		l.mu.Unlock()
		press(t, win32.KeyEvent{VK: win32.VKLShift, Up: true})
		if seen {
			time.Sleep(20 * time.Millisecond)
			return
		}
	}
	t.Fatal("the hook never saw a key press")
}

func press(t *testing.T, events ...win32.KeyEvent) {
	t.Helper()
	if err := win32.SimulateUserKeys(events...); err != nil {
		t.Fatalf("press keys: %v", err)
	}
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

func TestHookReportsRealKeyPresses(t *testing.T) {
	_, events := runListener(t, defaultBindings(t))
	press(t, win32.KeyEvent{VK: win32.VKLCtrl}, win32.KeyEvent{VK: win32.VKLAlt})
	expectEvent(t, events, EventPushToTalkDown)
	// Long enough for the held-key check to run while the keys are down.
	time.Sleep(2*heldCheck + 50*time.Millisecond)
	press(t, win32.KeyEvent{VK: win32.VKLAlt, Up: true})
	expectEvent(t, events, EventPushToTalkUp)
	press(t, win32.KeyEvent{VK: win32.VKLCtrl, Up: true})

	press(t, win32.KeyEvent{VK: win32.VKLCtrl}, win32.KeyEvent{VK: win32.VKLAlt})
	expectEvent(t, events, EventPushToTalkDown)
	press(t, win32.Press(uint16(KeySpace))...)
	expectEvent(t, events, EventHandsFree)
	press(t, win32.KeyEvent{VK: win32.VKLAlt, Up: true}, win32.KeyEvent{VK: win32.VKLCtrl, Up: true})
}

func TestHookIgnoresVooclInput(t *testing.T) {
	_, events := runListener(t, Bindings{PasteLast: mustParse(t, "F9")})
	if err := win32.SendKeys(win32.Press(0x78)...); err != nil {
		t.Fatal(err)
	}
	press(t, win32.Press(0x78)...)
	expectEvent(t, events, EventPasteLast)
	select {
	case e := <-events:
		t.Errorf("extra event %s: the hook reacted to Voocl's own input", e)
	case <-time.After(200 * time.Millisecond):
	}
}

func TestHookCapturesShortcut(t *testing.T) {
	l, events := runListener(t, defaultBindings(t))
	wait := startTestCapture(t.Context(), l)
	press(t,
		win32.KeyEvent{VK: win32.VKLCtrl}, win32.KeyEvent{VK: win32.VKLWin},
		win32.KeyEvent{VK: win32.VKLWin, Up: true}, win32.KeyEvent{VK: win32.VKLCtrl, Up: true},
	)
	got, err := wait()
	if err != nil || got.String() != "Ctrl+Win" {
		t.Errorf("Capture() = %s, %v, want Ctrl+Win", got, err)
	}
	select {
	case e := <-events:
		t.Errorf("event %s during capture, want none", e)
	case <-time.After(100 * time.Millisecond):
	}
}

func TestHookWatchesTheMouseWhenNeeded(t *testing.T) {
	l, events := runListener(t, defaultBindings(t))
	logged := make(logLines, 16)
	l.log = slog.New(slog.NewTextHandler(logged, &slog.HandlerOptions{Level: slog.LevelDebug}))
	l.SetBindings(Bindings{PushToTalk: mustParse(t, "Mouse5")})
	logged.waitFor(t, mouseOn)
	wintest.PressMouse(t, 2, true)
	expectEvent(t, events, EventPushToTalkDown)
	// Long enough for the held-key check to run while the button is down.
	time.Sleep(2*heldCheck + 50*time.Millisecond)
	wintest.PressMouse(t, 2, false)
	expectEvent(t, events, EventPushToTalkUp)

	l.SetBindings(defaultBindings(t))
	logged.waitFor(t, mouseOff)
	wait := startTestCapture(t.Context(), l)
	logged.waitFor(t, mouseOn)
	wintest.PressMouse(t, 1, true)
	wintest.PressMouse(t, 1, false)
	if got, err := wait(); err != nil || got.Key != Mouse4 {
		t.Errorf("Capture() = %s, %v, want Mouse4", got, err)
	}
	logged.waitFor(t, mouseOff)
}

// logLines receives the lines of a log.
type logLines chan string

func (l logLines) Write(p []byte) (int, error) {
	l <- string(p)
	return len(p), nil
}

func (l logLines) waitFor(t *testing.T, message string) {
	t.Helper()
	timeout := time.After(eventTimeout)
	for {
		select {
		case line := <-l:
			if strings.Contains(line, `msg="`+message+`"`) {
				return
			}
		case <-timeout:
			t.Fatalf("nothing logged %q", message)
		}
	}
}
