package overlay

import (
	"context"
	"math"
	"os"
	"runtime"
	"testing"
	"time"
	"unsafe"

	"github.com/sahaniindrajit/voocl/internal/macos"
)

// AppKit shows windows only while its main loop runs on the main thread, as
// in the app. LockOSThread in init keeps TestMain there.
func init() { runtime.LockOSThread() }

func TestMain(m *testing.M) {
	go func() { os.Exit(m.Run()) }()
	runAppKit()
}

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); !ok(); time.Sleep(time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

func runBar(t *testing.T) (*Bar, <-chan Action, unsafe.Pointer) {
	t.Helper()
	if _, _, width, _ := visibleArea(); width == 0 {
		t.Skip("no screen")
	}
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
	var panel unsafe.Pointer
	waitFor(t, "the panel", func() bool { panel = findPanel(); return panel != nil })
	return b, actions, panel
}

func visible(panel unsafe.Pointer) func() bool {
	return func() bool { return stateOf(panel).visible }
}

func hidden(panel unsafe.Pointer) func() bool {
	return func() bool { return !stateOf(panel).visible }
}

// screenPoint turns a point of the canvas, in logical pixels from its top
// left, into one of the screen from its top left, as the pointer uses.
func screenPoint(panel unsafe.Pointer, x, y float32) (float64, float64) {
	s := stateOf(panel)
	return s.x + float64(x), s.screenHeight - s.y - s.height + float64(y)
}

func TestBarShowsAndHides(t *testing.T) {
	b, _, panel := runBar(t)
	if stateOf(panel).visible {
		t.Fatal("the bar is visible while idle")
	}
	front, hadFront := macos.Frontmost()
	b.Show(View{Phase: Listening, Started: time.Now()})
	waitFor(t, "the bar to appear", visible(panel))
	s := stateOf(panel)
	if s.key || s.appActive {
		t.Error("showing the bar made Voocl the app in front")
	}
	if now, ok := macos.Frontmost(); hadFront && (!ok || now.PID != front.PID) {
		t.Errorf("showing the bar moved the focus from %s", front.Name)
	}
	x, y, width, _ := visibleArea()
	if math.Abs(s.x-(x+(width-canvasWidth)/2)) > 1 || math.Abs(s.y-(y+bottomGap)) > 0.5 || s.width != canvasWidth {
		t.Errorf("the bar is at %.1f,%.1f with width %.1f in %.1f,%.1f %.1f wide", s.x, s.y, s.width, x, y, width)
	}
	b.Show(View{Phase: Done})
	waitFor(t, "the bar to hide by itself", hidden(panel))

	// Time the second showing: on the hosted macOS runners the first one also
	// pays for setting up the panel, which happens once per run of the app.
	shownAt := time.Now()
	b.Show(View{Phase: Listening, Started: shownAt})
	waitFor(t, "the bar to appear again", visible(panel))
	if took := time.Since(shownAt); took > 250*time.Millisecond {
		t.Errorf("the bar took %v to appear, the target is 50ms", took)
	}
	b.Show(View{Phase: Done})
	waitFor(t, "the bar to hide again", hidden(panel))

	b.SetAlwaysShow(true)
	waitFor(t, "the idle pill", visible(panel))
	b.SetAlwaysShow(false)
	waitFor(t, "the idle pill to hide", hidden(panel))
}

func TestBarButtonClick(t *testing.T) {
	if !macos.Trusted() {
		t.Skip("clicking needs Accessibility")
	}
	b, actions, panel := runBar(t)
	view := View{Phase: Listening, HandsFree: true, Started: time.Now()}
	b.Show(view)
	waitFor(t, "the bar to appear", visible(panel))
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
	x, y := screenPoint(panel, stop.x+stop.w/2, stop.y+stop.h/2)
	macos.SimulatePointer(x, y)
	waitFor(t, "the bar to take clicks", func() bool { return !stateOf(panel).clickThrough })
	time.Sleep(50 * time.Millisecond) // a person clicks a moment after the pointer arrives
	macos.SimulateClick(x, y)
	select {
	case a := <-actions:
		if a != ActionStop {
			t.Errorf("clicked %s, want %s", a, ActionStop)
		}
	case <-time.After(5 * time.Second):
		t.Error("clicking the stop button did nothing")
	}
	if stateOf(panel).appActive {
		t.Error("clicking the bar made Voocl the app in front")
	}
}

func TestBarLetsClicksThroughWhenItsButtonGoes(t *testing.T) {
	if !macos.Trusted() {
		t.Skip("moving the pointer needs Accessibility")
	}
	b, _, panel := runBar(t)
	b.SetAlwaysShow(true)
	view := View{Phase: Listening, HandsFree: true, Started: time.Now()}
	b.Show(view)
	waitFor(t, "the bar to appear", visible(panel))
	time.Sleep(2 * resizeTime)
	same := newScene(func() float32 { return 0 }, false)
	c, err := newCanvas(1)
	if err != nil {
		t.Fatal(err)
	}
	same.show(view, start)
	same.draw(c, start.Add(time.Second))
	stop := same.buttons[0].area
	macos.SimulatePointer(screenPoint(panel, stop.x+stop.w/2, stop.y+stop.h/2))
	waitFor(t, "the bar to take clicks", func() bool { return !stateOf(panel).clickThrough })

	// The idle pill has no buttons and doesn't move, so no frame follows.
	b.Show(View{})
	waitFor(t, "the idle pill to let clicks through", func() bool { return stateOf(panel).clickThrough })
}

func TestBarLetsClicksThrough(t *testing.T) {
	if !macos.Trusted() {
		t.Skip("moving the pointer needs Accessibility")
	}
	b, actions, panel := runBar(t)
	b.Show(View{Phase: Listening, Started: time.Now()})
	waitFor(t, "the bar to appear", visible(panel))
	macos.SimulatePointer(screenPoint(panel, canvasWidth/2, pillCenterY))
	time.Sleep(10 * frameTime) // time to notice the pointer
	if !stateOf(panel).clickThrough {
		t.Error("the bar takes clicks where it has no button")
	}
	if len(actions) != 0 {
		t.Errorf("the bar reacted with %s", <-actions)
	}
}

func TestBarStopsWhileTheMainThreadWaits(t *testing.T) {
	if _, _, width, _ := visibleArea(); width == 0 {
		t.Skip("no screen")
	}
	b, err := New(Options{Level: func() float32 { return 0 }, OnAction: func(Action) {}})
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- b.Run(ctx) }()
	waitFor(t, "the panel", func() bool { return findPanel() != nil })

	busyMain(2 * time.Second)
	time.Sleep(100 * time.Millisecond) // the main thread is busy now
	stopAt := time.Now()
	cancel()
	if err := <-done; err != nil {
		t.Errorf("Run() = %v", err)
	}
	if took := time.Since(stopAt); took > 500*time.Millisecond {
		t.Errorf("Run took %v to stop: it waited for the main thread", took)
	}
}
