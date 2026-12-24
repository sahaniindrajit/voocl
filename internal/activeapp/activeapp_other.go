//go:build !windows && !linux && !darwin

package activeapp

import "github.com/sahaniindrajit/voocl/internal/appicon"

// Current returns the app the user is working in. ok is false if there's none.
func Current() (app App, ok bool) { return App{}, false }

// Open returns the apps with a window, the topmost one first.
func Open() []App { return nil }

// Icon returns an app's icon as a PNG or SVG file.
func Icon(App) ([]byte, error) { return nil, appicon.ErrNone }
