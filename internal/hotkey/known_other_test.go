//go:build !darwin

package hotkey

import "testing"

func TestUsedFor(t *testing.T) {
	testUsedFor(t, map[string]string{
		"Ctrl+C": "Copy", "Win+H": "Windows voice typing", "Ctrl+Win+D": "New desktop",
		"Ctrl+Alt": "", "Ctrl+Alt+Space": "", "Alt+Shift+Z": "",
	})
}
