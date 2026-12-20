package x11test

import (
	"testing"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

// Window is a plain window with the keyboard focus.
type Window struct {
	Conn   *x11.Conn
	ID     xproto.Window
	Events <-chan xgb.Event
}

// OpenWindow opens a window, gives it the focus and waits until it has it.
func OpenWindow(t *testing.T) *Window {
	t.Helper()
	c, err := x11.Connect(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	id, err := xproto.NewWindowId(c.Conn)
	if err != nil {
		t.Fatal(err)
	}
	w := &Window{Conn: c, ID: id, Events: c.Events()}
	t.Cleanup(func() {
		c.Close()
		for range w.Events { // what nobody looked at
		}
	})
	const mask = xproto.EventMaskKeyPress | xproto.EventMaskKeyRelease | xproto.EventMaskButtonPress | xproto.EventMaskFocusChange | xproto.EventMaskStructureNotify
	err = xproto.CreateWindowChecked(c.Conn, c.Screen.RootDepth, id, c.Root, 100, 100, 600, 400, 0,
		xproto.WindowClassInputOutput, c.Screen.RootVisual, xproto.CwEventMask, []uint32{mask}).Check()
	if err != nil {
		t.Fatal(err)
	}
	if err := xproto.MapWindowChecked(c.Conn, id).Check(); err != nil {
		t.Fatal(err)
	}
	Next[xproto.MapNotifyEvent](t, w)
	if err := xproto.SetInputFocusChecked(c.Conn, xproto.InputFocusParent, id, 0).Check(); err != nil {
		t.Fatal(err)
	}
	Next[xproto.FocusInEvent](t, w)
	if err := xproto.WarpPointerChecked(c.Conn, 0, c.Root, 0, 0, 0, 0, 300, 300).Check(); err != nil {
		t.Fatal(err)
	}
	return w
}

// Next returns the window's next event of type E.
func Next[E xgb.Event](t *testing.T, w *Window) E {
	t.Helper()
	timeout := time.After(5 * time.Second)
	for {
		select {
		case e := <-w.Events:
			if e, ok := e.(E); ok {
				return e
			}
		case <-timeout:
			var none E
			t.Fatalf("the window got no %T", none)
		}
	}
}
