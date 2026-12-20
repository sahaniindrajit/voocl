package portal

import (
	"os"
	"runtime"
)

// AppID identifies Voocl to the desktop. It's the name of its desktop entry.
const AppID = "io.github.sahaniindrajit.voocl"

// Needed reports whether this is a Wayland session, where apps need the
// portals for shortcuts and key presses.
func Needed() bool {
	return runtime.GOOS == "linux" && (os.Getenv("WAYLAND_DISPLAY") != "" || os.Getenv("XDG_SESSION_TYPE") == "wayland")
}
