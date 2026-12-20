package desktop

import _ "embed" // menu bar icons

// The icons are made by scripts/icons.
var (
	//go:embed icons/tray-dark.png
	iconTemplate []byte // macOS colors it to suit the menu bar
	//go:embed icons/tray-recording.png
	iconRecording []byte
)

func (t *tray) setIcon(recording bool) {
	if recording {
		t.icon.SetIcon(iconRecording)
	} else {
		t.icon.SetTemplateIcon(iconTemplate)
	}
}

// changed has nothing to do: the menu is built when it's opened.
func (t *tray) changed() {}
