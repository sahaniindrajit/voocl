package macos

/*
#cgo CFLAGS: -x objective-c
#cgo LDFLAGS: -framework AppKit -framework CoreGraphics
#include "apps_darwin.h"
*/
import "C"

import (
	"os"
	"unsafe"
)

// maxApps is the most apps WindowApps returns.
const maxApps = 64

// App is a running app.
type App struct {
	PID int
	// BundleID is like "com.apple.TextEdit", or "" for a program that isn't
	// a bundle.
	BundleID string
	Name     string
}

// IsSelf reports whether the app is this process.
func (a App) IsSelf() bool { return a.PID == os.Getpid() }

func appOf(c *C.App) App {
	return App{PID: int(c.pid), BundleID: C.GoString(c.bundleID), Name: C.GoString(c.name)}
}

// Frontmost returns the app that gets the keys. ok is false if there's none.
func Frontmost() (app App, ok bool) {
	c := C.frontmostApp()
	if c == nil {
		return App{}, false
	}
	defer C.freeApps(c, 1)
	return appOf(c), true
}

// WindowApps returns the apps with a window on the screen, the one in front
// first. Apps that live in the menu bar are left out.
func WindowApps() []App {
	var n C.int
	list := C.windowApps(maxApps, &n)
	if list == nil {
		return nil
	}
	defer C.freeApps(list, n)
	apps := make([]App, 0, int(n))
	for _, c := range unsafe.Slice(list, int(n)) {
		apps = append(apps, appOf(&c))
	}
	return apps
}

// Activate brings an app to the front. It returns false if that's not possible.
func Activate(pid int) bool { return bool(C.activateApp(C.int(pid))) }
