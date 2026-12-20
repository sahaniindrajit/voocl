package desktop

import (
	"bytes"
	"context"
	"encoding/xml"
	"fmt"
	"os"
	"path/filepath"
	"unsafe"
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

// setAutostart registers Voocl to start when the user signs in, or not, with a
// launch agent. The login item Wails registers on macOS 13 and later starts
// Voocl without BackgroundArg, which would open the window every time.
func (d *desktop) setAutostart(on bool) error {
	home, err := os.UserHomeDir()
	if err != nil {
		return fmt.Errorf("find home folder: %w", err)
	}
	exe, err := os.Executable()
	if err != nil {
		return fmt.Errorf("find Voocl's program file: %w", err)
	}
	return writeLaunchAgent(filepath.Join(home, "Library", "LaunchAgents", appID+".plist"), exe, on)
}

// writeLaunchAgent writes or removes the launch agent that starts exe when the
// user signs in. macOS reads it then; it doesn't start Voocl now.
func writeLaunchAgent(file, exe string, on bool) error {
	if !on {
		if err := os.Remove(file); err != nil && !os.IsNotExist(err) {
			return fmt.Errorf("stop starting with the system: %w", err)
		}
		return nil
	}
	escape := func(s string) string {
		var b bytes.Buffer
		_ = xml.EscapeText(&b, []byte(s)) // writing to a buffer doesn't fail
		return b.String()
	}
	agent := fmt.Sprintf(launchAgent, escape(appID), escape(exe), escape(BackgroundArg))
	if err := os.MkdirAll(filepath.Dir(file), 0o700); err != nil {
		return fmt.Errorf("start with the system: %w", err)
	}
	if err := os.WriteFile(file, []byte(agent), 0o644); err != nil { //nolint:gosec // launchd reads it as the user
		return fmt.Errorf("start with the system: %w", err)
	}
	return nil
}

// launchAgent starts a program in the user's desktop session when they sign
// in: the label, the program and its argument.
const launchAgent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>%s</string>
	<key>ProgramArguments</key>
	<array>
		<string>%s</string>
		<string>%s</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>LimitLoadToSessionType</key>
	<string>Aqua</string>
	<key>ProcessType</key>
	<string>Interactive</string>
</dict>
</plist>
`

// updatesItself reports whether this copy can replace itself with a new
// version. Not yet on macOS.
func updatesItself() bool { return false }

// updateFile is the name of the file in a release that replaces this one.
const updateFile = ""

// OpenLink opens a web address in the browser.
func (d *desktop) OpenLink(_ context.Context, url string) error { return d.app.Browser.OpenURL(url) }
