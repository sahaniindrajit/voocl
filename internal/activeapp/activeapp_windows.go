package activeapp

import (
	"cmp"
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/appicon"
	"github.com/sahaniindrajit/voocl/internal/win32"
)

// frameHost is the process that owns the windows of store apps. The app itself
// is in a child window.
const frameHost = "applicationframehost.exe"

// Current returns the app the user is working in. ok is false if there's none.
func Current() (app App, ok bool) {
	hwnd := windows.GetForegroundWindow()
	if hwnd == 0 || win32.IsShell(hwnd) {
		return App{}, false
	}
	return appOf(hwnd)
}

// Open returns the apps with a window, the topmost one first.
func Open() []App {
	var apps []App
	for hwnd := range win32.AppWindows() {
		app, ok := appOf(hwnd)
		if ok && !slices.ContainsFunc(apps, func(a App) bool { return a.ID == app.ID }) {
			apps = append(apps, app)
		}
	}
	return apps
}

func appOf(hwnd windows.HWND) (App, bool) {
	pid, err := win32.ProcessID(hwnd)
	if err != nil {
		return App{}, false // the window is gone
	}
	path, err := programOf(pid)
	if err != nil {
		return App{}, false // a protected program
	}
	if strings.EqualFold(filepath.Base(path), frameHost) {
		if path, err = programOf(storeApp(hwnd, pid)); err != nil {
			return App{}, false
		}
	}
	file := filepath.Base(path)
	name := cmp.Or(description(path), strings.TrimSuffix(file, filepath.Ext(file)))
	return App{ID: strings.ToLower(file), Name: name, IconAt: path}, true
}

// Visible reports whether the system tells which app the user is working in.
func Visible() bool { return true }

// Icon returns an app's icon as a PNG or SVG file.
func Icon(app App) ([]byte, error) { return appicon.FromProgram(app.IconAt) }

// programOf returns the path of a process's program.
func programOf(pid uint32) (string, error) {
	p, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return "", fmt.Errorf("open process: %w", err)
	}
	defer func() { _ = windows.CloseHandle(p) }() // only fails for an invalid handle
	buf := make([]uint16, windows.MAX_LONG_PATH)
	size := uint32(len(buf))
	if err := windows.QueryFullProcessImageName(p, 0, &buf[0], &size); err != nil {
		return "", fmt.Errorf("read program path: %w", err)
	}
	return windows.UTF16ToString(buf[:size]), nil
}

// search is what findOther looks for and finds.
type search struct{ not, found uint32 }

// findOther is an EnumChildWindows callback that stops at the first window of
// another process. Callbacks are never freed, so there's only this one.
//
//nolint:gochecknoglobals // see above
var findOther = syscall.NewCallback(func(hwnd windows.HWND, s *search) uintptr {
	if pid, err := win32.ProcessID(hwnd); err == nil && pid != s.not {
		s.found = pid
		return 0
	}
	return 1
})

// storeApp returns the process of the store app inside a window that belongs to
// the process host, or host if there's none.
func storeApp(hwnd windows.HWND, host uint32) uint32 {
	s := search{not: host}
	windows.EnumChildWindows(hwnd, findOther, unsafe.Pointer(&s))
	return cmp.Or(s.found, host)
}

// description returns the name a program gives itself (FileDescription in its
// version information), or "".
func description(path string) string {
	size, err := windows.GetFileVersionInfoSize(path, nil)
	if err != nil || size == 0 {
		return ""
	}
	info := make([]byte, size)
	if err := windows.GetFileVersionInfo(path, 0, size, unsafe.Pointer(&info[0])); err != nil {
		return ""
	}
	var lang *struct{ language, codepage uint16 }
	var n uint32
	err = windows.VerQueryValue(unsafe.Pointer(&info[0]), `\VarFileInfo\Translation`, unsafe.Pointer(&lang), &n)
	if err != nil || n == 0 {
		return ""
	}
	var text *uint16
	key := fmt.Sprintf(`\StringFileInfo\%04x%04x\FileDescription`, lang.language, lang.codepage)
	if err := windows.VerQueryValue(unsafe.Pointer(&info[0]), key, unsafe.Pointer(&text), &n); err != nil || n == 0 {
		return ""
	}
	return strings.TrimSpace(windows.UTF16PtrToString(text))
}
