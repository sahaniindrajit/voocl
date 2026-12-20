package overlay

import (
	"context"
	"testing"
	"time"

	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); !ok(); time.Sleep(time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

// screen is what a user of the bar sees and does.
type screen struct {
	t    *testing.T
	conn *x11.Conn
	bar  xproto.Window
}

func runBar(t *testing.T) (*Bar, <-chan Action, *screen) {
	t.Helper()
	s := &screen{t: t, conn: x11test.Start(t)}
	actions := make(chan Action, 8)
	b, err := New(Options{Level: func() float32 { return 0.5 }, OnAction: func(a Action) { actions <- a }})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- b.Run(ctx) }()
	t.Cleanup(func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("Run() = %v", err)
		}
	})
	waitFor(t, "the window", s.find)
	return b, actions, s
}

func (s *screen) find() bool {
	tree, err := xproto.QueryTree(s.conn.Conn, s.conn.Root).Reply()
	if err != nil {
		s.t.Fatal(err)
	}
	for _, w := range tree.Children {
		if string(s.conn.Property(w, "WM_NAME")) == windowName {
			s.bar = w
			return true
		}
	}
	return false
}

func (s *screen) visible() bool {
	a, err := xproto.GetWindowAttributes(s.conn.Conn, s.bar).Reply()
	return err == nil && a.MapState == xproto.MapStateViewable
}

func (s *screen) area() *xproto.GetGeometryReply {
	s.t.Helper()
	g, err := xproto.GetGeometry(s.conn.Conn, xproto.Drawable(s.bar)).Reply()
	if err != nil {
		s.t.Fatal(err)
	}
	return g
}

// pixel returns the color at a point of the screen, as 0xRRGGBB.
func (s *screen) pixel(x, y int16) uint32 {
	s.t.Helper()
	img, err := xproto.GetImage(s.conn.Conn, xproto.ImageFormatZPixmap, xproto.Drawable(s.conn.Root), x, y, 1, 1, 0xFFFFFFFF).Reply()
	if err != nil {
		s.t.Fatal(err)
	}
	return uint32(img.Data[2])<<16 | uint32(img.Data[1])<<8 | uint32(img.Data[0])
}

// click clicks at a point of the bar, in logical pixels.
func (s *screen) click(x, y float32) {
	s.t.Helper()
	g := s.area()
	if err := xproto.WarpPointerChecked(s.conn.Conn, 0, s.conn.Root, 0, 0, 0, 0, g.X+int16(x), g.Y+int16(y)).Check(); err != nil {
		s.t.Fatal(err)
	}
	for _, down := range []bool{true, false} {
		if err := s.conn.SendButton(1, down); err != nil {
			s.t.Fatal(err)
		}
	}
}

func TestBarShowsAndHides(t *testing.T) {
	b, _, s := runBar(t)
	window := x11test.OpenWindow(t)
	if s.visible() {
		t.Fatal("the bar is visible while idle")
	}
	shownAt := time.Now()
	b.Show(View{Phase: Listening, Started: shownAt})
	waitFor(t, "the bar to appear", s.visible)
	if took := time.Since(shownAt); took > 250*time.Millisecond {
		t.Errorf("the bar took %v to appear, the target is 50ms", took)
	}
	if focus, ok := s.conn.ActiveWindow(); !ok || focus != window.ID {
		t.Error("showing the bar took the focus away")
	}
	g := s.area()
	if g.X != (1280-canvasWidth)/2 || g.Y != 800-canvasHeight-bottomGap || g.Width != canvasWidth {
		t.Errorf("the bar is at %d,%d with width %d", g.X, g.Y, g.Width)
	}
	// Near the left end of the pill there's only ink, and nothing around it.
	const inkColor = 0x151B17
	waitFor(t, "the pill", func() bool {
		c := s.pixel(g.X+canvasWidth/2, g.Y+pillCenterY-pillHeight/2+4)
		for shift := 0; shift < 24; shift += 8 {
			if d := int(c>>shift&0xFF) - inkColor>>shift&0xFF; d > 8 && d < 248 {
				return false
			}
		}
		return true
	})
	if c := s.pixel(g.X+2, g.Y+pillCenterY); c != 0 {
		t.Errorf("the bar covers the screen next to the pill with %#x", c)
	}
	b.Show(View{Phase: Done})
	waitFor(t, "the bar to hide by itself", func() bool { return !s.visible() })

	b.SetAlwaysShow(true)
	waitFor(t, "the idle pill", s.visible)
	b.SetAlwaysShow(false)
	waitFor(t, "the idle pill to hide", func() bool { return !s.visible() })
}

func TestBarButtonClick(t *testing.T) {
	b, actions, s := runBar(t)
	view := View{Phase: Listening, HandsFree: true, Started: time.Now()}
	b.Show(view)
	waitFor(t, "the bar to appear", s.visible)
	time.Sleep(2 * resizeTime) // the pill finishes growing

	// Find the stop button by drawing the same view.
	same := newScene(func() float32 { return 0 }, false)
	c, err := newCanvas(1)
	if err != nil {
		t.Fatal(err)
	}
	same.show(view, start)
	same.draw(c, start.Add(time.Second))
	stop := same.buttons[0].area
	s.click(stop.x+stop.w/2, stop.y+stop.h/2)
	select {
	case a := <-actions:
		if a != ActionStop {
			t.Errorf("clicked %s, want %s", a, ActionStop)
		}
	case <-time.After(5 * time.Second):
		t.Error("clicking the stop button did nothing")
	}
}

func TestBarLetsClicksThrough(t *testing.T) {
	b, actions, s := runBar(t)
	window := x11test.OpenWindow(t)
	whole := []uint32{0, 0, 1280, 800}
	const all = xproto.ConfigWindowX | xproto.ConfigWindowY | xproto.ConfigWindowWidth | xproto.ConfigWindowHeight
	if err := xproto.ConfigureWindowChecked(s.conn.Conn, window.ID, all, whole).Check(); err != nil {
		t.Fatal(err)
	}
	b.Show(View{Phase: Listening, Started: time.Now()})
	waitFor(t, "the bar to appear", s.visible)
	s.click(canvasWidth/2, pillCenterY)
	if e := x11test.Next[xproto.ButtonPressEvent](t, window); e.Detail != 1 {
		t.Errorf("the app below got button %d", e.Detail)
	}
	if len(actions) != 0 {
		t.Errorf("the bar reacted with %s", <-actions)
	}
}
