package hotkey

import "testing"

func TestUsedFor(t *testing.T) {
	testUsedFor(t, map[string]string{
		"Win+C": "Copy", "Win+Space": "Spotlight", "Ctrl+Win+Q": "Lock screen",
		"Ctrl+C": "", "Ctrl+Alt": "", "Ctrl+Alt+Space": "", "Alt+Shift+Z": "",
	})
}
