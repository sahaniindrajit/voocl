//go:build !linux && !darwin

package desktop

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// localFolder is where programs keep data that isn't configuration.
func localFolder() (string, error) { return os.UserCacheDir() }

// Only WebKit on Linux needs these.
func prepareWebView() error        { return nil }
func configureWebView()            {}
func releaseWindow(unsafe.Pointer) {}

// startOutside calls start, which starts a program that isn't part of Voocl.
func startOutside(start func() error) error { return start() }

// setAutostart registers Voocl to start when the user signs in, or not.
func (d *desktop) setAutostart(on bool) error {
	if on {
		return d.app.Autostart.EnableWithOptions(application.AutostartOptions{Identifier: appName, Arguments: []string{BackgroundArg}})
	}
	return d.app.Autostart.Disable()
}

// updatesItself reports whether this is the copy that scripts/install.ps1 puts
// in place. Others are updated the way they were installed.
func updatesItself() bool {
	exe, err := os.Executable()
	if err != nil {
		return false
	}
	local, err := os.UserCacheDir()
	return err == nil && strings.EqualFold(exe, filepath.Join(local, "Programs", appName, "voocl.exe"))
}

// updateFile is the name of the file in a release that replaces this one.
const updateFile = "voocl-windows-amd64.exe"

// OpenLink opens a web address in the browser.
func (d *desktop) OpenLink(_ context.Context, url string) error { return d.app.Browser.OpenURL(url) }
