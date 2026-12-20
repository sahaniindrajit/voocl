package desktop

import (
	"context"
	"os"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// localFolder is Application Support, like the settings: the caches folder may
// be emptied by the system, and the models would be downloaded again.
func localFolder() (string, error) { return os.UserConfigDir() }

// Only WebKit on Linux needs these.
func prepareWebView() error        { return nil }
func configureWebView()            {}
func releaseWindow(unsafe.Pointer) {}

// startOutside calls start, which starts a program that isn't part of Voocl.
func startOutside(start func() error) error { return start() }

// setAutostart registers Voocl to start when the user signs in, or not.
func (d *desktop) setAutostart(on bool) error {
	if on {
		return d.app.Autostart.EnableWithOptions(application.AutostartOptions{Identifier: appID, Arguments: []string{BackgroundArg}})
	}
	return d.app.Autostart.Disable()
}

// updatesItself reports whether this copy can replace itself with a new
// version. Not yet on macOS.
func updatesItself() bool { return false }

// updateFile is the name of the file in a release that replaces this one.
const updateFile = ""

// OpenLink opens a web address in the browser.
func (d *desktop) OpenLink(_ context.Context, url string) error { return d.app.Browser.OpenURL(url) }
