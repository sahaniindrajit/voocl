package paste

import "github.com/sahaniindrajit/voocl/internal/win32"

var procSetForegroundWindow = user32.NewProc("SetForegroundWindow")

// focusLastApp brings the topmost window of another app to the foreground.
func (s *winSystem) focusLastApp() bool {
	for hwnd := range win32.AppWindows() {
		ok, _, _ := procSetForegroundWindow.Call(uintptr(hwnd))
		return ok != 0
	}
	return false
}
