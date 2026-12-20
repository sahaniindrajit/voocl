package overlay

// #include "window_darwin.h"
import "C"

import (
	"time"
	"unsafe"
)

// What tests need to see the bar as the user does. Go's tests can't call C.

// panelState is where the bar's panel is and how it behaves. Places are in
// points from the bottom left of the main screen.
type panelState struct {
	x, y, width, height float64
	visible             bool
	key                 bool // gets the keys
	clickThrough        bool
	appActive           bool // Voocl is the app in front
	screenHeight        float64
}

// findPanel returns the bar's panel, or nil before Run made it.
func findPanel() unsafe.Pointer { return C.barFind() }

func stateOf(panel unsafe.Pointer) panelState {
	s := C.barState(panel)
	return panelState{
		x: float64(s.x), y: float64(s.y), width: float64(s.width), height: float64(s.height),
		visible: bool(s.visible), key: bool(s.key), clickThrough: bool(s.clickThrough),
		appActive: bool(s.appActive), screenHeight: float64(s.screenHeight),
	}
}

// visibleArea returns the part of the screen the bar sits in, like panelState.
func visibleArea() (x, y, width, height float64) {
	s := C.barScreen(C.double(mainWait.Seconds()))
	return float64(s.x), float64(s.y), float64(s.width), float64(s.height)
}

// busyMain keeps the main thread busy for a while, as the app does when it
// quits: it waits for everything to stop.
func busyMain(d time.Duration) { C.barBusyMain(C.double(d.Seconds())) }

// runAppKit runs AppKit's main loop on the calling thread, which must be the
// main thread, until the process ends. Wails runs it in the app; tests that
// show the bar run it themselves.
func runAppKit() { C.runAppKit() }
