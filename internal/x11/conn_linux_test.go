package x11_test

import (
	"sync"
	"testing"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xfixes"
	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

func TestRawEventsDontBreakTheConnection(t *testing.T) {
	user := x11test.Start(t)
	c := x11test.Connect(t)
	if err := c.WatchInput(true); err != nil {
		t.Fatal(err)
	}
	events := make(chan xgb.Event, 100)
	go func() {
		for e := range c.Events() {
			if _, ok := e.(xproto.MappingNotifyEvent); !ok { // normal when another keyboard is used
				events <- e
			}
		}
	}()
	for range 5 {
		x11test.Press(t, user, 'a')
		x11test.Release(t, user, 'a')
		if err := user.SendButton(8, true); err != nil {
			t.Fatal(err)
		}
		if err := user.SendButton(8, false); err != nil {
			t.Fatal(err)
		}
		// Replies still arrive between events.
		if _, err := c.Keyboard(); err != nil {
			t.Fatal(err)
		}
	}
	keyboard, err := c.Keyboard()
	if err != nil {
		t.Fatal(err)
	}
	a, _ := keyboard.Find('a')
	for i := range 20 {
		select {
		case e := <-events:
			raw, ok := e.(x11.RawEvent)
			button := i%4 >= 2
			if !ok || !raw.Valid() || raw.Button != button || raw.Down != (i%2 == 0) || !button && raw.Code != a || button && raw.Code != 8 {
				t.Fatalf("event %d = %v", i, e)
			}
		case <-time.After(5 * time.Second):
			t.Fatalf("only %d events", i)
		}
	}
}

func TestKeysDown(t *testing.T) {
	c := x11test.Start(t)
	keyboard, err := c.Keyboard()
	if err != nil {
		t.Fatal(err)
	}
	code, _ := keyboard.Find(x11.SymControlL)
	for _, want := range []bool{true, false} {
		if err := c.SendKey(code, want); err != nil {
			t.Fatal(err)
		}
		if down, err := c.KeysDown(); err != nil || down(code) != want {
			t.Errorf("Ctrl is down = %v, %v, want %v", !want, err, want)
		}
	}
	if spare, ok := keyboard.Spare(); !ok || spare == code {
		t.Errorf("Spare() = %d, %v", spare, ok)
	}
}

// Several parts of Voocl have a connection of their own, and some come and go.
func TestConnectionsAtTheSameTime(t *testing.T) {
	user := x11test.Start(t)
	w := x11test.OpenWindow(t)
	var all sync.WaitGroup
	for range 8 {
		all.Go(func() {
			for range 5 {
				c, err := x11.Connect(t.Context())
				if err != nil {
					t.Error(err)
					return
				}
				if err := c.WatchInput(true); err != nil {
					t.Error(err)
				}
				if active, ok := c.ActiveWindow(); !ok || active != w.ID {
					t.Errorf("ActiveWindow() = %d, %v, want %d", active, ok, w.ID)
				}
				if got := c.WorkArea(); got.Dx() != 1280 {
					t.Errorf("WorkArea() = %v", got)
				}
				c.Close()
			}
		})
	}
	for range 20 {
		x11test.Press(t, user, 'a')
		x11test.Release(t, user, 'a')
	}
	all.Wait()
}

func TestErrorsAreAnswered(t *testing.T) {
	c := x11test.Start(t)
	// 0xFF isn't a region, which is an error of the extension's own.
	err := xfixes.DestroyRegionChecked(c.Conn, 0xFF).Check()
	if err == nil {
		t.Error("destroying a region that doesn't exist worked")
	}
}
