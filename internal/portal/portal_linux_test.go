package portal

import (
	"context"
	"errors"
	"log/slog"
	"maps"
	"slices"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/portal/portaltest"
)

// limit is how long tests wait for something that should happen at once.
const limit = 10 * time.Second

func connect(t *testing.T) *Conn {
	t.Helper()
	c, err := Connect(t.Context(), "com.example.Voocl", slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(c.Close)
	return c
}

var wanted = []Shortcut{{"talk", "Dictate", "CTRL+ALT+d"}, {"copy", "Copy", ""}}

func next(t *testing.T, s *Shortcuts) (ShortcutEvent, bool) {
	t.Helper()
	select {
	case e, ok := <-s.Events():
		return e, ok
	case <-time.After(limit):
		t.Fatal("nothing happened")
		return ShortcutEvent{}, false
	}
}

func TestShortcuts(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{})
	s, err := connect(t).BindShortcuts(t.Context(), wanted)
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"register com.example.Voocl", "bind talk: Dictate, CTRL+ALT+d", "bind copy: Copy, <nil>"}
	if got := d.Calls(); !slices.Equal(got, want) {
		t.Errorf("calls %q, want %q", got, want)
	}
	if want := map[string]string{"talk": "Press CTRL+ALT+d", "copy": ""}; !maps.Equal(s.Triggers(), want) {
		t.Errorf("triggers %q, want %q", s.Triggers(), want)
	}

	const presses = 20
	for range presses {
		d.Press("talk", true)
		d.Press("talk", false)
	}
	for i := range 2 * presses {
		if e, ok := next(t, s); !ok || e.ID != "talk" || e.Pressed != (i%2 == 0) {
			t.Fatalf("event %d is %+v, %t", i, e, ok)
		}
	}
	d.PressElsewhere("talk")
	d.Change("talk", "F9")
	if e, _ := next(t, s); !maps.Equal(e.Triggers, map[string]string{"talk": "F9"}) {
		t.Errorf("after a change: %+v", e)
	}
	if err := s.Configure(t.Context()); err != nil {
		t.Error(err)
	}
	d.WaitFor("configure")
	s.Close()
	if e, ok := next(t, s); ok {
		t.Errorf("event %+v after closing", e)
	}
	d.WaitFor("close session")
}

func TestShortcutsEnd(t *testing.T) {
	for name, end := range map[string]func(*portaltest.Desktop){
		"session closed":   (*portaltest.Desktop).EndSession,
		"portals are gone": (*portaltest.Desktop).Stop,
	} {
		t.Run(name, func(t *testing.T) {
			d := portaltest.Start(t, &portaltest.Desktop{})
			s, err := connect(t).BindShortcuts(t.Context(), wanted)
			if err != nil {
				t.Fatal(err)
			}
			end(d)
			if e, ok := next(t, s); ok {
				t.Errorf("got %+v, want the end", e)
			}
		})
	}
}

func TestOlderDesktop(t *testing.T) {
	portaltest.Start(t, &portaltest.Desktop{NoRegistry: true})
	if _, err := connect(t).BindShortcuts(t.Context(), wanted); err != nil {
		t.Error(err)
	}
}

func TestUserSaysNo(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{Answer: 1})
	c := connect(t)
	if _, err := c.BindShortcuts(t.Context(), wanted); !errors.Is(err, ErrDenied) {
		t.Errorf("BindShortcuts() = %v, want ErrDenied", err)
	}
	d.WaitFor("close session")
	if _, _, err := c.Keyboard(t.Context(), ""); !errors.Is(err, ErrDenied) {
		t.Errorf("Keyboard() = %v, want ErrDenied", err)
	}
}

func TestUserDoesNotAnswer(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{Silent: true})
	c := connect(t)
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() {
		_, err := c.BindShortcuts(ctx, wanted)
		done <- err
	}()
	d.WaitFor("waiting")
	cancel()
	if err := <-done; !errors.Is(err, context.Canceled) {
		t.Errorf("BindShortcuts() = %v, want it canceled", err)
	}
	d.WaitFor("close request")
}

func TestKeyboard(t *testing.T) {
	d := portaltest.Start(t, &portaltest.Desktop{KeyError: 99})
	k, token, err := connect(t).Keyboard(t.Context(), "last")
	if err != nil || token != "next" {
		t.Fatalf("Keyboard() = %q, %v", token, err)
	}
	if err := k.Press(t.Context(), 42, 110); err != nil {
		t.Error(err)
	}
	if err := k.Press(t.Context(), 42, 99); err == nil {
		t.Error("no error for a key that can't be pressed")
	}
	want := []string{
		"register com.example.Voocl", "select types 1, persist 2, token last",
		"key 42 1", "key 110 1", "key 110 0", "key 42 0",
		"key 42 1", "key 99 1", "key 42 0",
	}
	if got := d.Calls(); !slices.Equal(got, want) {
		t.Errorf("calls %q\nwant  %q", got, want)
	}
	ended := k.Ended()
	d.EndSession()
	select {
	case <-ended:
	case <-time.After(limit):
		t.Error("the end of the permission wasn't noticed")
	}
}
