package hotkey

import (
	"context"
	"errors"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/portal/portaltest"
)

// listen runs a Listener on a desktop and returns its events.
func listen(t *testing.T, opts Options) (*Listener, <-chan Event) {
	t.Helper()
	t.Setenv("WAYLAND_DISPLAY", "wayland-test")
	events := make(chan Event, 100)
	opts.OnEvent = func(e Event) { events <- e }
	l, err := New(opts)
	if err != nil {
		t.Fatal(err)
	}
	l.desktop.retry = 10 * time.Millisecond
	l.desktop.repeats = func(context.Context) Repeats { return Repeats{} }
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- l.Run(ctx) }()
	t.Cleanup(func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("Run() = %v", err)
		}
	})
	return l, events
}

func expect(t *testing.T, events <-chan Event, want ...Event) {
	t.Helper()
	for _, w := range want {
		select {
		case got := <-events:
			if got != w {
				t.Fatalf("got %s, want %s", got, w)
			}
		case <-time.After(20 * time.Second):
			t.Fatalf("no %s", w)
		}
	}
}

func TestDesktopShortcuts(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{Version: 2})
	l, events := listen(t, Options{Bindings: Bindings{
		PushToTalk: []Shortcut{{ModCtrl | ModAlt, 0}},
		HandsFree:  []Shortcut{{0, Mouse4}, {ModCtrl | ModAlt, KeySpace}},
	}})
	expect(t, events, EventDesktopChanged, EventDesktopChanged) // asking, ready
	want := map[Action]string{ActionPushToTalk: "ALT+SHIFT+d", ActionHandsFree: "CTRL+ALT+space"}
	if got := l.Desktop(); got == nil || got.Status != DesktopReady || !got.Configurable || !maps.Equal(got.Shortcuts, want) {
		t.Errorf("Desktop() = %+v, want %v", got, want)
	}
	if err := l.AskDesktop(t.Context()); err != nil {
		t.Errorf("AskDesktop() = %v though it's ready", err)
	}

	d.Press("unknown", true)
	talk, hands := string(ActionPushToTalk), string(ActionHandsFree)
	d.Press(talk, true)
	d.Press(talk, true) // the desktop repeats it
	expect(t, events, EventPushToTalkDown)
	if !l.Held() {
		t.Error("Held() = false while a shortcut is held")
	}
	d.Press(talk, false)
	d.Press(talk, false)
	d.Press(hands, true)
	d.Press(hands, true)
	d.Press(hands, false)
	d.Press(string(ActionEditSelection), true)
	d.Press(string(ActionEditSelection), false)
	d.Press(string(ActionCancel), true)
	d.Press(string(ActionCancel), false)
	expect(t, events, EventPushToTalkUp, EventHandsFree, EventEditDown, EventEditUp, EventCancel)
	for end := time.Now().Add(10 * time.Second); l.Held(); time.Sleep(time.Millisecond) {
		if time.Now().After(end) {
			t.Fatal("Held() stays true after everything was released")
		}
	}

	d.Change(talk, "Press <Control><Shift>F9")
	expect(t, events, EventDesktopChanged)
	if got := l.Desktop().Shortcuts; !maps.Equal(got, map[Action]string{ActionPushToTalk: "Ctrl+Shift+F9"}) {
		t.Errorf("after a change: %v", got)
	}
	if err := l.Configure(t.Context()); err != nil {
		t.Error(err)
	}
	d.WaitFor("configure")
}

// The desktop ends it in the middle of a dictation, and Voocl connects again.
func TestDesktopRestarts(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{})
	l, events := listen(t, Options{})
	expect(t, events, EventDesktopChanged, EventDesktopChanged)
	d.Press(string(ActionPushToTalk), true)
	expect(t, events, EventPushToTalkDown)
	d.EndSession()
	expect(t, events, EventPushToTalkUp, EventDesktopChanged, EventDesktopChanged, EventDesktopChanged) // waiting, asking, ready
	if got := l.Desktop(); got.Status != DesktopReady || got.Configurable {
		t.Errorf("Desktop() = %+v after connecting again", got)
	}
}

func TestDesktopRefuses(t *testing.T) {
	tests := map[string]struct {
		desktop *portaltest.Desktop
		want    DesktopStatus
	}{
		"user says no": {&portaltest.Desktop{Answer: 1}, DesktopDeclined},
		"no shortcuts": {&portaltest.Desktop{NoShortcuts: true}, DesktopMissing},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			portaltest.Start(t, tt.desktop)
			l, events := listen(t, Options{AskLater: true})
			expect(t, events, EventDesktopChanged)
			if got := l.Desktop().Status; got != DesktopUnasked || len(tt.desktop.Calls()) > 0 {
				t.Errorf("status = %s, calls %q before asking", got, tt.desktop.Calls())
			}
			for range 2 { // the user can be asked again
				if err := l.AskDesktop(t.Context()); err != nil {
					t.Error(err)
				}
				expect(t, events, EventDesktopChanged, EventDesktopChanged)
				if got := l.Desktop().Status; got != tt.want {
					t.Errorf("status = %s, want %s", got, tt.want)
				}
			}
			if err := l.Configure(t.Context()); !errors.Is(err, ErrUnsupported) {
				t.Errorf("Configure() = %v without shortcuts", err)
			}
		})
	}
}

func TestAskDesktopCanceled(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{Silent: true})
	l, events := listen(t, Options{AskLater: true})
	expect(t, events, EventDesktopChanged)
	ctx, cancel := context.WithCancel(t.Context())
	go func() {
		d.WaitFor("waiting")
		cancel()
	}()
	if err := l.AskDesktop(ctx); !errors.Is(err, context.Canceled) {
		t.Errorf("AskDesktop() = %v", err)
	}
}

// GNOME doesn't report the release if a modifier is released first. It repeats
// presses while the keys are held, though.
func TestReleaseWithoutReport(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{})
	t.Setenv("WAYLAND_DISPLAY", "wayland-test")
	events := make(chan Event, 100)
	l, err := New(Options{OnEvent: func(e Event) { events <- e }})
	if err != nil {
		t.Fatal(err)
	}
	const delay, interval = 300 * time.Millisecond, 20 * time.Millisecond
	l.desktop.repeats = func(context.Context) Repeats { return Repeats{delay, interval} }
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	go func() { _ = l.Run(ctx) }()
	expect(t, events, EventDesktopChanged, EventDesktopChanged)

	talk := string(ActionPushToTalk)
	start := time.Now()
	d.Press(talk, true)
	expect(t, events, EventPushToTalkDown)
	time.Sleep(delay) // the first repeat comes later than the others
	for range 20 {
		d.Press(talk, true)
		time.Sleep(interval)
	}
	held := time.Since(start)
	expect(t, events, EventPushToTalkUp)
	if took := time.Since(start); took < held || took > held+time.Second {
		t.Errorf("released after %v, held for %v", took, held)
	}

	d.Press(string(ActionHandsFree), true) // and released right away
	expect(t, events, EventHandsFree)
	for end := time.Now().Add(10 * time.Second); l.Held(); time.Sleep(time.Millisecond) {
		if time.Now().After(end) {
			t.Fatal("Held() stays true")
		}
	}
	d.Press(talk, true)
	d.Press(talk, false) // reported
	expect(t, events, EventPushToTalkDown, EventPushToTalkUp)
	select {
	case e := <-events:
		t.Errorf("unexpected %s", e)
	case <-time.After(delay + 2*slack):
	}
}

func TestGNOMERepeats(t *testing.T) {
	dir := t.TempDir()
	script := "#!/bin/sh\ncase $3 in repeat) echo true;; delay) echo uint32 500;; repeat-interval) echo uint32 30;; esac\n"
	if err := os.WriteFile(filepath.Join(dir, "gsettings"), []byte(script), 0o700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", dir)
	t.Setenv("XDG_CURRENT_DESKTOP", "ubuntu:GNOME")
	if got, want := gnomeRepeats(t.Context()), (Repeats{500 * time.Millisecond, 30 * time.Millisecond}); got != want {
		t.Errorf("gnomeRepeats() = %v, want %v", got, want)
	}
	t.Setenv("XDG_CURRENT_DESKTOP", "KDE")
	if got := gnomeRepeats(t.Context()); got != (Repeats{}) {
		t.Errorf("gnomeRepeats() = %v on KDE", got)
	}
}

func TestReadable(t *testing.T) {
	tests := map[string]string{
		"Press <Control><Alt>space": "Ctrl+Alt+Space", "Presione <Shift><Alt>d": "Shift+Alt+D", "<Super>Page_Up": "Super+PageUp",
		"Ctrl+Alt+Space": "Ctrl+Alt+Space", "Press <Control>KP_5": "Ctrl+KP 5", "Press <Level5>x": "Press <Level5>x", "Press F9": "F9", "": "",
	}
	for description, want := range tests {
		if got := readable(description); got != want {
			t.Errorf("readable(%q) = %q, want %q", description, got, want)
		}
	}
}

func TestTrigger(t *testing.T) {
	tests := map[string]string{
		"Ctrl+Alt+Space": "CTRL+ALT+space", "Win+Shift+Z": "SHIFT+LOGO+z", "F9": "F9", "Ctrl+5": "CTRL+5", "Ctrl+Num5": "CTRL+KP_5",
		"Ctrl+;": "CTRL+semicolon", "Ctrl+PageUp": "CTRL+Page_Up", "Ctrl+Alt": "", "Mouse4": "", "Ctrl+Enter": "CTRL+Return",
	}
	for text, want := range tests {
		s, err := Parse(text)
		if err != nil {
			t.Fatal(err)
		}
		if got := trigger(s); got != want {
			t.Errorf("trigger(%s) = %q, want %q", text, got, want)
		}
	}
	for _, n := range namedKeys { // what's missing can't be suggested
		if symName(n.key) == "" && !n.key.IsMouse() && !slices.Contains([]string{"CapsLock"}, n.name) {
			t.Errorf("%s has no name for desktops", n.name)
		}
	}
}
