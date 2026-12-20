package desktop

import (
	"runtime/debug"

	"golang.org/x/sys/windows"
)

// freeMemory gives memory back that isn't needed while Voocl waits in the
// tray, mostly the parts of the web view that stay loaded after it's closed.
// Windows loads them again when they're used.
func freeMemory() error {
	debug.FreeOSMemory()
	const all = ^uintptr(0)
	return windows.SetProcessWorkingSetSizeEx(windows.CurrentProcess(), all, all, 0)
}
