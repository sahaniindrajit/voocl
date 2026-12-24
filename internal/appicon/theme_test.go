package appicon

import (
	"errors"
	"strings"
	"testing"
)

func TestFromTheme(t *testing.T) {
	user, system := t.TempDir(), t.TempDir()
	const svg = `<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>`
	write(t, picture(t, 128, red), system, "icons", "hicolor", "128x128", "apps", "zen.png")
	write(t, picture(t, 48, blue), system, "icons", "hicolor", "48x48", "apps", "zen.png")
	write(t, []byte(svg), system, "icons", "hicolor", "scalable", "apps", "notes.svg")
	write(t, picture(t, 32, blue), system, "pixmaps", "old.png")
	write(t, []byte("text"), system, "pixmaps", "broken.png")
	path := write(t, picture(t, 32, red), user, "app", "logo.png")
	dirs := []string{user, system}
	for name, want := range map[string]any{"zen": red, "old": blue, path: red} {
		if data, err := FromTheme(name, dirs); err != nil || colorAt(t, data, 0, 0) != want {
			t.Errorf("FromTheme(%q) = %d bytes, %v", name, len(data), err)
		}
	}
	if data, err := FromTheme("notes", dirs); err != nil || string(data) != svg || !strings.Contains(Icon{Data: data}.Type(), "svg") {
		t.Errorf("FromTheme(notes) = %q, %v", data, err)
	}
	for _, name := range []string{"", "broken", "missing"} {
		if _, err := FromTheme(name, dirs); !errors.Is(err, ErrNone) {
			t.Errorf("FromTheme(%q) = %v, want ErrNone", name, err)
		}
	}
}
