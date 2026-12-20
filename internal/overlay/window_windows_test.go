package overlay

import (
	"context"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/win32/wintest"
)

var (
	procFindWindow      = user32.NewProc("FindWindowW")
	procIsWindowVisible = user32.NewProc("IsWindowVisible")
	procSetCursorPos    = user32.NewProc("SetCursorPos")
	procMouseEvent      = user32.NewProc("mouse_event")
	procGetWindowRect   = user32.NewProc("GetWindowRect")
)

func findBar() uintptr {
	class, _ := windows.UTF16PtrFromString(windowClass)
	hwnd, _, _ := procFindWindow.Call(uintptr(unsafe.Pointer(class)), 0)
	return hwnd
}

func barVisible() bool {
	v, _, _ := procIsWindowVisible.Call(findBar())
	return v != 0
}

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); !ok(); time.Sleep(time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

func runBar(t *testing.T) (*Bar, <-chan Action) {
	t.Helper()
	wintest.LockDesktop(t)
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
		if findBar() != 0 {
			t.Error("the window is still there after Run returned")
		}
	})
	waitFor(t, "the window", func() bool { return findBar() != 0 })
	return b, actions
}

func TestBarShowsAndHides(t *testing.T) {
	b, _ := runBar(t)
	if barVisible() {
		t.Fatal("the bar is visible while idle")
	}
	before := windows.GetForegroundWindow()
	shownAt := time.Now()
	b.Show(View{Phase: Listening, Started: shownAt})
	waitFor(t, "the bar to appear", barVisible)
	took := time.Since(shownAt)
	t.Logf("visible after %v", took)
	if took > 250*time.Millisecond {
		t.Errorf("the bar took %v to appear, the target is 50ms", took)
	}
	if after := windows.GetForegroundWindow(); after != before {
		t.Error("showing the bar changed the focused window")
	}
	b.Show(View{Phase: Done})
	waitFor(t, "the bar to hide by itself", func() bool { return !barVisible() })

	b.SetAlwaysShow(true)
	waitFor(t, "the idle pill", barVisible)
	b.SetAlwaysShow(false)
	waitFor(t, "the idle pill to hide", func() bool { return !barVisible() })
}

func TestBarButtonClick(t *testing.T) {
	b, actions := runBar(t)
	view := View{Phase: Listening, HandsFree: true, Started: time.Now()}
	b.Show(view)
	waitFor(t, "the bar to appear", barVisible)

	// Find the stop button by drawing the same view.
	var r winRect
	_, _, _ = procGetWindowRect.Call(findBar(), uintptr(unsafe.Pointer(&r)))
	scale := float32(r.right-r.left) / canvasWidth
	s := newScene(func() float32 { return 0 }, false)
	c, err := newCanvas(1)
	if err != nil {
		t.Fatal(err)
	}
	s.show(view, start)
	s.draw(c, start.Add(time.Second))
	stop := s.buttons[0].area
	x := r.left + int32((stop.x+stop.w/2)*scale)
	y := r.top + int32((stop.y+stop.h/2)*scale)

	_, _, _ = procSetCursorPos.Call(uintptr(x), uintptr(y))
	time.Sleep(300 * time.Millisecond) // the pill finishes growing and notices the pointer
	const leftDown, leftUp = 2, 4
	_, _, _ = procMouseEvent.Call(leftDown, 0, 0, 0, 0)
	_, _, _ = procMouseEvent.Call(leftUp, 0, 0, 0, 0)
	select {
	case a := <-actions:
		if a != ActionStop {
			t.Errorf("clicked %s, want %s", a, ActionStop)
		}
	case <-time.After(5 * time.Second):
		t.Error("clicking the stop button did nothing")
	}
}
