package overlay

import (
	"context"
	"fmt"
	"runtime"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

const (
	windowClass = "VooclFloatingBar"

	// frameTime is the timer interval while something moves.
	frameTime = 15 * time.Millisecond
	// bottomGap is the space between the canvas and the taskbar, in logical
	// pixels. The canvas itself has room for the shadow below the pill.
	bottomGap = 2
)

// window is the running bar. All its methods run on the window's thread.
type window struct {
	bar    *Bar
	hwnd   windows.HWND
	scene  *scene
	canvas *canvas
	bitmap *bitmap
	origin point // top left corner on the screen, in physical pixels

	timer        uintptr
	shown        bool
	clickThrough bool
	pressed      Action
}

// Run shows the bar until ctx is done. It needs its own OS thread, because
// Windows ties a window to the thread that created it.
func (b *Bar) Run(ctx context.Context) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	// Draw at each monitor's real resolution. Older Windows versions without
	// this function just scale the bar.
	if procSetThreadDpiAwarenessContext.Find() == nil {
		_, _, _ = procSetThreadDpiAwarenessContext.Call(dpiPerMonitorV2) // returns the previous context
	}

	w := &window{bar: b, scene: newScene(b.opts.Level, false), clickThrough: true}
	if err := w.create(); err != nil {
		return fmt.Errorf("create floating bar: %w", err)
	}
	defer w.destroy()

	hwnd := uintptr(w.hwnd)
	b.setWake(func() { _, _, _ = procPostMessage.Call(hwnd, wmWake, 0, 0) }) // fails only once the window is gone
	defer b.setWake(nil)
	stop := context.AfterFunc(ctx, func() { _, _, _ = procPostMessage.Call(hwnd, wmStop, 0, 0) }) // as above
	defer stop()
	w.takeRequest()

	var m message
	for {
		r, _, err := procGetMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		switch int32(r) {
		case 0:
			return nil
		case -1:
			return fmt.Errorf("read floating bar messages: %w", err)
		}
		_, _, _ = procDispatchMessage.Call(uintptr(unsafe.Pointer(&m))) // returns the window procedure's result
	}
}

func (w *window) create() error {
	class, err := windows.UTF16PtrFromString(windowClass)
	if err != nil {
		return err
	}
	wc := windowClassEx{
		wndProc:   windows.NewCallback(w.handle),
		className: class,
	}
	wc.size = uint32(unsafe.Sizeof(wc))
	if r, _, err := procRegisterClassEx.Call(uintptr(unsafe.Pointer(&wc))); r == 0 {
		return fmt.Errorf("register class: %w", err)
	}
	r, _, err := procCreateWindowEx.Call(
		wsExLayered|wsExTopmost|wsExNoActivate|wsExToolWindow|wsExTransparent,
		uintptr(unsafe.Pointer(class)), 0, wsPopup, 0, 0, 0, 0, 0, 0, 0, 0)
	if r == 0 {
		w.unregister()
		return fmt.Errorf("create window: %w", err)
	}
	w.hwnd = windows.HWND(r)
	return nil
}

func (w *window) destroy() {
	w.stopTimer()
	w.bitmap.free()
	_, _, _ = procDestroyWindow.Call(uintptr(w.hwnd)) // the window is gone either way
	w.unregister()
}

func (w *window) unregister() {
	if class, err := windows.UTF16PtrFromString(windowClass); err == nil {
		_, _, _ = procUnregisterClass.Call(uintptr(unsafe.Pointer(class)), 0) // only matters for a second Run
	}
}

// handle is the window procedure.
func (w *window) handle(hwnd windows.HWND, msg uint32, wParam, lParam uintptr) uintptr {
	switch msg {
	case wmWake:
		w.takeRequest()
		return 0
	case wmTimer:
		w.frame(time.Now())
		return 0
	case wmDisplayChange, wmSettingChange, wmDpiChanged:
		// The taskbar moved or the screen changed.
		if w.shown {
			w.place()
			w.frame(time.Now())
		}
		return 0
	case wmMouseActivate:
		return maNoActivate
	case wmLButtonDown:
		w.pressed = w.scene.hover
		return 0
	case wmLButtonUp:
		if w.pressed != "" && w.pressed == w.scene.hover {
			w.bar.opts.OnAction(w.pressed)
		}
		w.pressed = ""
		return 0
	case wmStop:
		_, _, _ = procPostQuitMessage.Call(0) // returns nothing
		return 0
	}
	r, _, _ := procDefWindowProc.Call(uintptr(hwnd), uintptr(msg), wParam, lParam)
	return r
}

// takeRequest applies what Show and SetAlwaysShow asked for.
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

// frame draws the picture for now, or hides the window if there is none.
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
	w.present()
	if w.scene.animating() {
		w.startTimer()
	} else {
		w.stopTimer()
	}
}

func (w *window) hide() {
	w.stopTimer()
	if w.shown {
		_, _, _ = procShowWindow.Call(uintptr(w.hwnd), swHide) // returns whether it was visible
		w.shown = false
	}
}

// place puts the bar at the bottom center of the monitor with the active
// window, and prepares a canvas for that monitor's scale.
func (w *window) place() bool {
	monitor, _, _ := procMonitorFromWindow.Call(uintptr(windows.GetForegroundWindow()), monitorDefaultToPrimary)
	info := monitorInfo{}
	info.size = uint32(unsafe.Sizeof(info))
	if ok, _, err := procGetMonitorInfo.Call(monitor, uintptr(unsafe.Pointer(&info))); ok == 0 {
		w.bar.log.Warn("find monitor for the floating bar", "err", err)
		return false
	}
	scale := monitorScale(monitor)
	if w.canvas == nil || w.canvas.scale != scale {
		c, err := newCanvas(scale)
		if err != nil {
			w.bar.log.Error("prepare floating bar", "err", err)
			return false
		}
		size := c.img.Bounds().Size()
		bmp, err := newBitmap(size.X, size.Y)
		if err != nil {
			w.bar.log.Error("prepare floating bar", "err", err)
			return false
		}
		w.bitmap.free()
		w.canvas, w.bitmap = c, bmp
	}
	size := w.canvas.img.Bounds().Size()
	w.origin = point{
		x: (info.work.left + info.work.right - int32(size.X)) / 2,
		y: info.work.bottom - int32(size.Y) - int32(bottomGap*scale),
	}
	return true
}

// trackPointer makes the window clickable only while the pointer is on a
// button. Everywhere else clicks go to the app below.
func (w *window) trackPointer() {
	var p point
	w.scene.hover = ""
	if ok, _, _ := procGetCursorPos.Call(uintptr(unsafe.Pointer(&p))); ok != 0 {
		x := float32(p.x-w.origin.x) / w.canvas.scale
		y := float32(p.y-w.origin.y) / w.canvas.scale
		w.scene.hover, _ = w.scene.buttonAt(x, y)
	}
	clickThrough := w.scene.hover == ""
	if clickThrough == w.clickThrough {
		return
	}
	w.clickThrough = clickThrough
	style := uintptr(wsExLayered | wsExTopmost | wsExNoActivate | wsExToolWindow)
	if clickThrough {
		style |= wsExTransparent
		w.pressed = ""
	}
	index := gwlExStyle
	_, _, _ = procSetWindowLongPtr.Call(uintptr(w.hwnd), uintptr(index), style) // returns the previous style
}

// present copies the canvas to the screen (UpdateLayeredWindow).
func (w *window) present() {
	if err := w.bitmap.show(w.hwnd, w.origin, w.canvas.img); err != nil {
		w.bar.log.Warn("draw floating bar", "err", err)
		return
	}
	if !w.shown {
		w.shown = true
		// Other top-most windows may have opened since the last time.
		top := hwndTopmost
		_, _, _ = procSetWindowPos.Call(uintptr(w.hwnd), uintptr(top), 0, 0, 0, 0, swpNoSize|swpNoMove|swpNoActivate|swpShowWindow) // worst case the bar is covered
	}
}

func (w *window) startTimer() {
	if w.timer == 0 {
		w.timer, _, _ = procSetTimer.Call(uintptr(w.hwnd), 1, uintptr(frameTime.Milliseconds()), 0) // without it the bar stands still
	}
}

func (w *window) stopTimer() {
	if w.timer != 0 {
		_, _, _ = procKillTimer.Call(uintptr(w.hwnd), 1) // fails only if the timer is gone
		w.timer = 0
	}
}

func (b *Bar) setWake(f func()) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.wake = f
}
