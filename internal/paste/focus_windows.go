package paste

import (
	"slices"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	procGetTopWindow        = user32.NewProc("GetTopWindow")
	procGetWindow           = user32.NewProc("GetWindow")
	procGetWindowLong       = user32.NewProc("GetWindowLongW")
	procIsIconic            = user32.NewProc("IsIconic")
	procSetForegroundWindow = user32.NewProc("SetForegroundWindow")
)

// focusLastApp brings the topmost window of another app to the foreground. It
// goes through all windows from top to bottom (GetTopWindow, GetWindow).
func (s *winSystem) focusLastApp() bool {
	const gwHwndNext = 2
	// The list can change meanwhile; the limit rules out going in circles.
	const limit = 5000
	hwnd, _, _ := procGetTopWindow.Call(0)
	for range limit {
		if hwnd == 0 {
			return false
		}
		if isAppWindow(windows.HWND(hwnd)) {
			ok, _, _ := procSetForegroundWindow.Call(hwnd)
			return ok != 0
		}
		hwnd, _, _ = procGetWindow.Call(hwnd, gwHwndNext)
	}
	return false
}

// isAppWindow reports whether hwnd is a window the user could have typed in.
func isAppWindow(hwnd windows.HWND) bool {
	const (
		gwlExStyle     = -20
		wsExToolWindow = 0x00000080
		wsExNoActivate = 0x08000000
		dwmwaCloaked   = 14
	)
	if !windows.IsWindowVisible(hwnd) || slices.Contains(shellClasses, className(hwnd)) {
		return false
	}
	if minimized, _, _ := procIsIconic.Call(uintptr(hwnd)); minimized != 0 {
		return false
	}
	index := int32(gwlExStyle)
	style, _, _ := procGetWindowLong.Call(uintptr(hwnd), uintptr(index))
	if style&(wsExToolWindow|wsExNoActivate) != 0 {
		return false
	}
	// Windows on other virtual desktops and suspended store apps are visible
	// but cloaked.
	var cloaked uint32
	err := windows.DwmGetWindowAttribute(hwnd, dwmwaCloaked, unsafe.Pointer(&cloaked), uint32(unsafe.Sizeof(cloaked)))
	if err == nil && cloaked != 0 {
		return false
	}
	var pid uint32
	if _, err := windows.GetWindowThreadProcessId(hwnd, &pid); err != nil {
		return false
	}
	return pid != windows.GetCurrentProcessId()
}
