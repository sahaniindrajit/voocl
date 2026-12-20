package activeapp

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

func TestCurrent(t *testing.T) {
	x11test.Start(t)
	if app, ok := Current(); ok {
		t.Errorf("Current() = %+v without any window", app)
	}
	x11test.OpenTextBox(t, "Voocl-test", false)
	if app, ok := Current(); !ok || app != (App{ID: "voocl-test", Name: "Voocl-test"}) {
		t.Errorf("Current() = %+v, %v", app, ok)
	}
}

func TestNameOf(t *testing.T) {
	user, system := t.TempDir(), t.TempDir()
	write := func(dir, file, text string) {
		t.Helper()
		path := filepath.Join(dir, "applications", file)
		if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	write(system, "google-chrome.desktop", "#!/usr/bin/env xdg-open\n[Desktop Action new]\nName=New window\n[Desktop Entry]\nName[de]=Chrom\nName = Google Chrome\n")
	write(system, "code.desktop", "[Desktop Entry]\nName=Code\n")
	write(user, "code.desktop", "[Desktop Entry]\nName=Visual Studio Code\n")
	write(system, "broken.desktop", "[Desktop Entry]\nExec=broken\n")
	for class, want := range map[string]string{
		"Google-chrome": "Google Chrome", "Code": "Visual Studio Code", "firefox": "Firefox", "broken": "Broken", "../../x": "../../x", "élan": "Élan",
	} {
		if got := nameOf(class, []string{user, system}); got != want {
			t.Errorf("nameOf(%q) = %q, want %q", class, got, want)
		}
	}
}
