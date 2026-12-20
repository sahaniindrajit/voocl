package hotkey

import (
	"context"
	"fmt"
	"runtime"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/win32"
)

const (
	whKeyboardLL = 13
	wmApp        = 0x8000 // asks the hook's thread to call updateMouse
	wmQuit       = 0x0012
	wmKeyDown    = 0x0100
	wmSysKeyDown = 0x0104
	wmTimer      = 0x0113

	// fakeCtrlScan is the scan code of the left Ctrl press Windows invents
	// for AltGr. AltGr types characters, so it must not count as Ctrl+Alt.
	fakeCtrlScan = 0x21D

	// heldCheck is how often held keys are verified while push-to-talk is
	// active, in case their release was missed.
	heldCheck = 250 * time.Millisecond
)

var (
	user32                  = windows.NewLazySystemDLL("user32.dll")
	procSetWindowsHookEx    = user32.NewProc("SetWindowsHookExW")
	procUnhookWindowsHookEx = user32.NewProc("UnhookWindowsHookEx")
	procCallNextHookEx      = user32.NewProc("CallNextHookEx")
	procPeekMessage         = user32.NewProc("PeekMessageW")
	procGetMessage          = user32.NewProc("GetMessageW")
	procPostThreadMessage   = user32.NewProc("PostThreadMessageW")
	procSetTimer            = user32.NewProc("SetTimer")
	procKillTimer           = user32.NewProc("KillTimer")
)

// keyboardEvent mirrors KBDLLHOOKSTRUCT.
type keyboardEvent struct {
	vk        uint32
	scan      uint32
	flags     uint32
	time      uint32
	extraInfo uintptr
}

// message mirrors MSG.
type message struct {
	hwnd    windows.HWND
	message uint32
	wParam  uintptr
	lParam  uintptr
	time    uint32
	pt      struct{ x, y int32 }
}

// Run installs the keyboard hook (SetWindowsHookEx, WH_KEYBOARD_LL) and
// handles key events until ctx is done. It needs its own OS thread with a
// message loop, because Windows calls the hook on the thread that installed
// it.
func (l *Listener) Run(ctx context.Context) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()

	h := &hook{Listener: l, thread: windows.GetCurrentThreadId()}
	callback := windows.NewCallback(func(code int32, wParam uintptr, e *keyboardEvent) uintptr {
		if code >= 0 && h.onKey(wParam, e) {
			return 1
		}
		r, _, _ := procCallNextHookEx.Call(0, uintptr(code), wParam, uintptr(unsafe.Pointer(e)))
		return r
	})
	handle, _, err := procSetWindowsHookEx.Call(whKeyboardLL, callback, 0, 0)
	if handle == 0 {
		return fmt.Errorf("install keyboard hook: %w", err)
	}
	defer func() {
		if ok, _, err := procUnhookWindowsHookEx.Call(handle); ok == 0 {
			l.log.Warn("remove keyboard hook", "err", err)
		}
	}()

	var msg message
	// Creates the thread's message queue, so messages sent from now on arrive.
	_, _, _ = procPeekMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0, 0) // usually 0, as there's no message yet
	stop := context.AfterFunc(ctx, func() { h.post(wmQuit) })
	defer stop()
	l.mu.Lock()
	l.wake = func() { h.post(wmApp) }
	l.mu.Unlock()
	h.updateMouse()
	defer h.releaseMouse()

	for {
		r, _, err := procGetMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
		switch int32(r) {
		case 0:
			return nil
		case -1:
			return fmt.Errorf("read hook messages: %w", err)
		}
		switch msg.message {
		case wmTimer:
			h.checkHeldKeys(0)
		case wmApp:
			h.updateMouse()
		}
	}
}

// hook is the state of a running Listener. Its methods run on the hook's
// thread.
type hook struct {
	*Listener
	thread uint32
	timer  uintptr // held-key check, 0 when off
	mouse  uintptr // the mouse hook, 0 when off
	// onMouse is the mouse hook's callback. Callbacks are never freed, so it's
	// created once, when it's first needed.
	onMouse uintptr
}

// post sends a message to the hook's thread.
func (h *hook) post(message uintptr) {
	_, _, _ = procPostThreadMessage.Call(uintptr(h.thread), message, 0, 0) // fails only if the thread is already gone
}

// onKey handles one key event and reports whether to hide it from apps.
func (h *hook) onKey(wParam uintptr, e *keyboardEvent) bool {
	if e.extraInfo == win32.InputTag || (e.vk == win32.VKLCtrl && e.scan == fakeCtrlScan) {
		return false
	}
	return h.onButton(Key(e.vk), wParam == wmKeyDown || wParam == wmSysKeyDown)
}

// onButton handles a press or release of a key or mouse button and reports
// whether to hide it from apps.
func (h *hook) onButton(key Key, down bool) bool {
	if down {
		h.checkHeldKeys(key)
	}
	h.mu.Lock()
	r := h.matcher.handle(key, down, time.Now())
	h.mu.Unlock()
	h.apply(r)
	return r.swallow
}

// checkHeldKeys releases modifiers the matcher thinks are held but the
// keyboard says aren't. That happens when the release went to the lock screen
// or a permission prompt. except is the key currently being handled.
func (h *hook) checkHeldKeys(except Key) {
	h.mu.Lock()
	var stale []Key
	if h.matcher.capture == nil {
		for _, k := range h.matcher.heldKeys() {
			if k != except && !win32.IsKeyDown(uint16(k)) {
				stale = append(stale, k)
			}
		}
	}
	r := h.matcher.forget(stale, time.Now())
	h.mu.Unlock()
	h.apply(r)
}

// apply reports events, sends the mask key and runs the held-key check only
// while push-to-talk is held.
func (h *hook) apply(r result) {
	for _, ev := range r.events {
		h.onEvent(ev)
	}
	if r.mask {
		if err := win32.SendKeys(win32.Press(win32.VKMask)...); err != nil {
			h.log.Warn("send mask key", "err", err)
		}
	}
	h.mu.Lock()
	talking := h.matcher.talking
	h.mu.Unlock()
	switch {
	case talking && h.timer == 0:
		h.timer, _, _ = procSetTimer.Call(0, 0, uintptr(heldCheck.Milliseconds()), 0) // without it only the missed-release check is lost
	case !talking && h.timer != 0:
		_, _, _ = procKillTimer.Call(0, h.timer) // fails only if the timer is already gone
		h.timer = 0
	}
}
