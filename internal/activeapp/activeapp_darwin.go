package activeapp

import (
	"strings"

	"github.com/sahaniindrajit/voocl/internal/appicon"
	"github.com/sahaniindrajit/voocl/internal/macos"
)

// Current returns the app the user is working in. ok is false if there's none,
// or if it's Voocl.
func Current() (app App, ok bool) {
	front, ok := macos.Frontmost()
	if !ok || front.IsSelf() {
		return App{}, false
	}
	return appOf(front)
}

// Open returns the apps with a window, the topmost one first.
func Open() []App {
	var apps []App
	for _, a := range macos.WindowApps() {
		if app, ok := appOf(a); ok && !a.IsSelf() {
			apps = append(apps, app)
		}
	}
	return apps
}

// appOf names an app by its bundle identifier, which stays the same when the
// app is renamed or moved. Programs without one can't have a style.
func appOf(a macos.App) (App, bool) {
	if a.BundleID == "" {
		return App{}, false
	}
	name := a.Name
	if name == "" {
		name = a.BundleID
	}
	return App{ID: strings.ToLower(a.BundleID), Name: name, IconAt: a.Path}, true
}

// Visible reports whether the system tells which app the user is working in.
func Visible() bool { return true }

// Icon returns an app's icon as a PNG or SVG file.
func Icon(app App) ([]byte, error) {
	data := macos.AppIcon(app.IconAt, appicon.Size)
	if data == nil {
		return nil, appicon.ErrNone
	}
	return appicon.FromPNG(data)
}
