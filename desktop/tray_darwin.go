package desktop

import _ "embed" // menu bar icons

// The icons are made by scripts/icons. Both are templates, which macOS colors
// to suit the menu bar: a red icon would come out in that color too.
var (
	//go:embed icons/tray-dark.png
	iconTemplate []byte
	//go:embed icons/tray-recording-mac.png
	iconRecording []byte // filled
)

func (t *tray) setIcon(recording bool) {
	if recording {
		t.icon.SetTemplateIcon(iconRecording)
	} else {
		t.icon.SetTemplateIcon(iconTemplate)
	}
}

// changed has nothing to do: the menu is built when it's opened.
func (t *tray) changed() {}
