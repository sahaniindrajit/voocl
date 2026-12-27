package activeapp

import (
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/wayland/waylandtest"
	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

func TestCurrent(t *testing.T) {
	x11test.Start(t)
	if app, ok := Current(); ok {
		t.Errorf("Current() = %+v without any window", app)
	}
	x11test.OpenTextBox(t, "Voocl-test", false)
	if app, ok := Current(); !ok || app != (App{ID: "voocl-test", Name: "Voocl-test", IconAt: "voocl-test"}) {
		t.Errorf("Current() = %+v, %v", app, ok)
	}
}

func TestWayland(t *testing.T) {
	t.Setenv("XDG_DATA_HOME", t.TempDir())
	t.Setenv("XDG_DATA_DIRS", t.TempDir())
	chat, files := App{ID: "chat", Name: "Chat", IconAt: "chat"}, App{ID: "files", Name: "Files", IconAt: "files"}
	desktop := waylandtest.Window{App: "shell", State: 0x1 | 0x1000}
	for _, tt := range []struct {
		name    string
		windows []waylandtest.Window
		current App
		open    []App
	}{
		{"an app", []waylandtest.Window{{App: "files"}, {App: "Chat"}, {App: "io.github.sahaniindrajit.voocl"}, {App: "Chat", State: 1}}, chat, []App{chat, files}},
		{"the desktop", []waylandtest.Window{desktop, {App: "files", State: 0x2}, {App: "Chat"}}, App{}, []App{chat}},
		{"secret", nil, App{}, nil},
	} {
		t.Run(tt.name, func(t *testing.T) {
			waylandtest.Start(t, &waylandtest.Desktop{Windows: tt.windows})
			if app, ok := Current(); app != tt.current || ok != (tt.current != App{}) {
				t.Errorf("Current() = %+v, %t, want %+v", app, ok, tt.current)
			}
			if apps := Open(); !slices.Equal(apps, tt.open) {
				t.Errorf("Open() = %+v, want %+v", apps, tt.open)
			}
			if Visible() != (tt.windows != nil) {
				t.Errorf("Visible() = %t", Visible())
			}
		})
	}
}

func TestDescribe(t *testing.T) {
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
	write(system, "google-chrome.desktop", "#!/usr/bin/env xdg-open\n[Desktop Action new]\nName=New window\nIcon=new\n[Desktop Entry]\nName[de]=Chrom\nName = Google Chrome\nIcon=chrome-logo\n")
	write(system, "code.desktop", "[Desktop Entry]\nName=Code\n")
	write(user, "code.desktop", "[Desktop Entry]\nName=Visual Studio Code\n")
	write(system, "broken.desktop", "[Desktop Entry]\nExec=broken\n")
	for class, want := range map[string][2]string{
		"Google-chrome": {"Google Chrome", "chrome-logo"}, "Code": {"Visual Studio Code", ""}, "firefox": {"Firefox", "firefox"},
		"broken": {"Broken", "broken"}, "../../x": {"../../x", "../../x"}, "élan": {"Élan", "élan"},
	} {
		if name, icon := describe(class, []string{user, system}); name != want[0] || icon != want[1] {
			t.Errorf("describe(%q) = %q, %q, want %q", class, name, icon, want)
		}
	}
}
