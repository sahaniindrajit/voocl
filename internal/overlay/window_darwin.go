package overlay

/*
#cgo CFLAGS: -x objective-c
#cgo LDFLAGS: -framework AppKit -framework QuartzCore
#include "window_darwin.h"
*/
import "C"

import (
	"context"
	"errors"
	"runtime/cgo"
	"time"
	"unsafe"
)

const (
	// frameTime is the time between pictures while something moves.
	frameTime = 16 * time.Millisecond
	// bottomGap is the space between the canvas and the Dock or the edge of
	// the screen, in points.
	bottomGap = 2
	// startWait is how long Run waits for AppKit, which starts after the bar.
	startWait = 30 * time.Second
	// mainWait is how long the bar waits for the main thread otherwise. The
	// main thread may be waiting for the bar to stop.
	mainWait = time.Second
)

// window is the running bar: a panel that never becomes the key window, so
// the app the user works in keeps the keys. Only the goroutine of Run uses it.
type window struct {
	bar    *Bar
	panel  unsafe.Pointer
	scene  *scene
	canvas *canvas
	origin [2]float64 // bottom left corner on the screen, in points

	buttons   chan bool // mouse button presses and releases on the panel
	shown     bool
	clickable bool
	pressed   Action
}

// Run shows the bar until ctx is done. AppKit runs the panel on the main
// thread, which the app's event loop must keep running.
func (b *Bar) Run(ctx context.Context) error {
	w := &window{bar: b, scene: newScene(b.opts.Level, false), buttons: make(chan bool, 8)}
	handle := cgo.NewHandle(w)
	w.panel = C.barCreate(C.uintptr_t(handle), C.double(startWait.Seconds()))
	if w.panel == nil {
		handle.Delete()
		return errors.New("create floating bar: AppKit didn't answer")
	}
	defer func() {
		// Clicks on the panel carry the handle until it's gone.
		if C.barDestroy(w.panel, C.double(mainWait.Seconds())) {
			handle.Delete()
		}
	}()

	wake := make(chan struct{}, 1)
	b.setWake(func() {
		select {
		case wake <- struct{}{}:
		default: // it's awake already
		}
	})
	defer b.setWake(nil)
	ticker := time.NewTicker(frameTime)
	defer ticker.Stop()
	w.takeRequest()
	for {
		var tick <-chan time.Time
		if w.shown && w.scene.animating() {
			tick = ticker.C
		}
		select {
		case <-ctx.Done():
			return nil
		case <-wake:
			w.takeRequest()
		case now := <-tick:
			w.frame(now)
		case down := <-w.buttons:
			w.click(down)
		}
	}
}

//export barButton
func barButton(handle C.uintptr_t, down C.bool) {
	if w, ok := cgo.Handle(handle).Value().(*window); ok {
		select {
		case w.buttons <- bool(down):
		default: // clicks faster than the bar can handle
		}
	}
}

func (w *window) click(down bool) {
	if down {
		w.pressed = w.scene.hover
		return
	}
	if w.pressed != "" && w.pressed == w.scene.hover {
		w.bar.opts.OnAction(w.pressed)
	}
	w.pressed = ""
}

func (w *window) takeRequest() {
	b := w.bar
	b.mu.Lock()
	view := b.requested
	b.requested = nil
	w.scene.alwaysShow = b.alwaysShow
	b.mu.Unlock()

	now := time.Now()
	if view != nil {
		w.scene.show(*view, now)
	}
	w.frame(now)
}

func (w *window) frame(now time.Time) {
	if !w.scene.visible() || !w.shown && !w.place() {
		w.hide()
		return
	}
	w.scene.draw(w.canvas, now)
	if !w.scene.visible() { // the fade-out just finished
		w.hide()
		return
	}
	// After drawing, so it finds the buttons shown now: a still picture gets
	// no next frame. The highlight follows in the next one.
	w.trackPointer()
	size := w.canvas.img.Bounds().Size()
	C.barShow(w.panel, unsafe.Pointer(&w.canvas.img.Pix[0]), C.int(size.X), C.int(size.Y),
		C.double(w.origin[0]), C.double(w.origin[1]), C.double(w.canvas.scale))
	w.shown = true
}

func (w *window) hide() {
	if w.shown {
		C.barHide(w.panel)
		w.shown = false
	}
}

// place puts the bar at the bottom center of the screen the user works on,
// above the Dock.
func (w *window) place() bool {
	screen := C.barScreen(C.double(mainWait.Seconds()))
	if screen.width <= 0 {
		w.bar.log.Warn("find screen for the floating bar")
		return false
	}
	scale := float32(screen.scale)
	if w.canvas == nil || w.canvas.scale != scale {
		c, err := newCanvas(scale)
		if err != nil {
			w.bar.log.Error("prepare floating bar", "err", err)
			return false
		}
		w.canvas = c
	}
	width := float64(w.canvas.img.Bounds().Dx()) / float64(scale)
	w.origin = [2]float64{float64(screen.x) + (float64(screen.width)-width)/2, float64(screen.y) + bottomGap}
	return true
}

// trackPointer finds the button under the pointer. Clicks elsewhere go
// through the panel to the window below.
func (w *window) trackPointer() {
	var x, y C.double
	C.barPointer(&x, &y)
	height := float64(w.canvas.img.Bounds().Dy()) / float64(w.canvas.scale)
	w.scene.hover, _ = w.scene.buttonAt(float32(float64(x)-w.origin[0]), float32(w.origin[1]+height-float64(y)))
	clickable := w.scene.hover != ""
	if clickable != w.clickable {
		w.clickable = clickable
		C.barClickable(w.panel, C.bool(clickable))
		if !clickable {
			w.pressed = ""
		}
	}
}

func (b *Bar) setWake(f func()) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.wake = f
}
