//go:build !linux && !darwin

package desktop

import _ "embed" // tray icons

// The icons are made by scripts/icons.
var (
	//go:embed icons/tray-dark.png
	iconDark []byte // for a light taskbar
	//go:embed icons/tray-light.png
	iconLight []byte // for a dark taskbar
	//go:embed icons/tray-recording.png
	iconRecording []byte
)

func (t *tray) setIcon(recording bool) {
	if recording {
		t.icon.SetIcon(iconRecording).SetDarkModeIcon(iconRecording)
	} else {
		t.icon.SetIcon(iconDark).SetDarkModeIcon(iconLight)
	}
}

// changed has nothing to do: the menu is built when it's opened.
func (t *tray) changed() {}
