//go:build !linux

package desktop

import (
	"context"
	"os"
	"unsafe"
)

// localFolder is where programs keep data that isn't configuration.
func localFolder() (string, error) { return os.UserCacheDir() }

// Only WebKit on Linux needs these.
func prepareWebView() error        { return nil }
func configureWebView()            {}
func releaseWindow(unsafe.Pointer) {}

// OpenLink opens a web address in the browser.
func (d *desktop) OpenLink(_ context.Context, url string) error { return d.app.Browser.OpenURL(url) }
