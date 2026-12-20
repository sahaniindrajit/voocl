package hotkey

import (
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/win32"
)

const (
	whMouseLL     = 14
	wmMButtonDown = 0x0207
	wmMButtonUp   = 0x0208
	wmXButtonDown = 0x020B
	wmXButtonUp   = 0x020C
)

// Log messages that tests wait for.
const (
	mouseOn  = "watching the mouse"
	mouseOff = "not watching the mouse"
)

// mouseEvent mirrors MSLLHOOKSTRUCT.
type mouseEvent struct {
	pt        struct{ x, y int32 }
	data      uint32
	flags     uint32
	time      uint32
	extraInfo uintptr
}

// updateMouse installs or removes the mouse hook (SetWindowsHookEx,
// WH_MOUSE_LL). Windows calls it for every mouse movement, so it only runs
// while it's needed.
func (h *hook) updateMouse() {
	h.mu.Lock()
	needed := h.matcher.needsMouse()
	h.mu.Unlock()
	switch {
	case !needed:
		h.releaseMouse()
	case h.mouse == 0:
		if h.onMouse == 0 {
			h.onMouse = windows.NewCallback(h.mouseProc)
		}
		handle, _, err := procSetWindowsHookEx.Call(whMouseLL, h.onMouse, 0, 0)
		if handle == 0 {
			h.log.Error("install mouse hook", "err", err)
			return
		}
		h.mouse = handle
		h.log.Debug(mouseOn)
	}
}

func (h *hook) releaseMouse() {
	if h.mouse == 0 {
		return
	}
	if ok, _, err := procUnhookWindowsHookEx.Call(h.mouse); ok == 0 {
		h.log.Warn("remove mouse hook", "err", err)
	}
	h.mouse = 0
	h.log.Debug(mouseOff)
}

func (h *hook) mouseProc(code int32, wParam uintptr, e *mouseEvent) uintptr {
	if key, down, ok := mouseButton(wParam, e.data); code >= 0 && ok && e.extraInfo != win32.InputTag {
		hide := h.onButton(key, down)
		if !down {
			h.post(wmApp) // the hook may have been kept only for this release
		}
		if hide {
			return 1
		}
	}
	r, _, _ := procCallNextHookEx.Call(0, uintptr(code), wParam, uintptr(unsafe.Pointer(e)))
	return r
}

// mouseButton returns which button a mouse message is about. ok is false for
// the main buttons, the wheel and movements.
func mouseButton(message uintptr, data uint32) (key Key, down, ok bool) {
	switch message {
	case wmMButtonDown, wmMButtonUp:
		return MouseMiddle, message == wmMButtonDown, true
	case wmXButtonDown, wmXButtonUp:
		// The high word is 1 or 2.
		return Mouse4 + Key(data>>16) - 1, message == wmXButtonDown, true
	}
	return 0, false, false
}
