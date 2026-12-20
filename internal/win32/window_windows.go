package win32

import (
	"fmt"
	"iter"
	"slices"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	procGetTopWindow  = user32.NewProc("GetTopWindow")
	procGetWindow     = user32.NewProc("GetWindow")
	procGetWindowLong = user32.NewProc("GetWindowLongW")
	procIsIconic      = user32.NewProc("IsIconic")
)

// IsShell reports whether hwnd belongs to the desktop or the taskbar, which
// have focus when no app does.
func IsShell(hwnd windows.HWND) bool {
	return slices.Contains([]string{"Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"}, className(hwnd))
}

func className(hwnd windows.HWND) string {
	var buf [256]uint16
	n, err := windows.GetClassName(hwnd, &buf[0], int32(len(buf)))
	if err != nil {
		return ""
	}
	return windows.UTF16ToString(buf[:n])
}

// AppWindows goes through the windows of other apps that the user could have
// worked in, from top to bottom (GetTopWindow, GetWindow).
func AppWindows() iter.Seq[windows.HWND] {
	const gwHwndNext = 2
	// The list can change meanwhile; the limit rules out going in circles.
	const limit = 5000
	return func(yield func(windows.HWND) bool) {
		hwnd, _, _ := procGetTopWindow.Call(0)
		for range limit {
			if hwnd == 0 || isAppWindow(windows.HWND(hwnd)) && !yield(windows.HWND(hwnd)) {
				return
			}
			hwnd, _, _ = procGetWindow.Call(hwnd, gwHwndNext)
		}
	}
}

func isAppWindow(hwnd windows.HWND) bool {
	const (
		gwlExStyle     = -20
		wsExToolWindow = 0x00000080
		wsExNoActivate = 0x08000000
		dwmwaCloaked   = 14
	)
	if !windows.IsWindowVisible(hwnd) || IsShell(hwnd) {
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
	pid, err := ProcessID(hwnd)
	return err == nil && pid != windows.GetCurrentProcessId()
}

// ProcessID returns the process a window belongs to.
func ProcessID(hwnd windows.HWND) (uint32, error) {
	var pid uint32
	if _, err := windows.GetWindowThreadProcessId(hwnd, &pid); err != nil {
		return 0, fmt.Errorf("find process of window: %w", err)
	}
	return pid, nil
}
