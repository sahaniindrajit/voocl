package desktop

import _ "embed" // tray icons

// The icons are made by scripts/icons. Panels don't tell whether they are
// light or dark, so these are visible on both.
var (
	//go:embed icons/tile.png
	iconIdle []byte
	//go:embed icons/tile-recording.png
	iconRecording []byte
)

func (t *tray) setIcon(recording bool) {
	if recording {
		t.icon.SetIcon(iconRecording)
	} else {
		t.icon.SetIcon(iconIdle)
	}
}

// changed updates the menu. The panel has a copy of it and shows that on its
// own.
func (t *tray) changed() { t.icon.SetMenu(t.menu()) }
