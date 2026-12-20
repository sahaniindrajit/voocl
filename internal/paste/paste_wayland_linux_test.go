package paste

import (
	"os"
	"path/filepath"
	"slices"
	"sync/atomic"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/portal/portaltest"
	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

// onWayland starts a desktop whose portal presses keys on a real X server.
func onWayland(t *testing.T, d *portaltest.Desktop) *portaltest.Desktop {
	t.Helper()
	user := x11test.Start(t)
	t.Setenv("WAYLAND_DISPLAY", "wayland-test")
	d.OnKey = func(code int32, down bool) {
		const offset = 8 // between the kernel's and X's numbers
		if err := user.SendKey(byte(code+offset), down); err != nil {
			t.Error(err)
		}
	}
	return portaltest.Start(t, d)
}

func waylandPaster(t *testing.T, opts Options) *Paster {
	t.Helper()
	opts.Clock = clock.Real()
	p, err := New(t.Context(), opts)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { p.Close(t.Context()) })
	return p
}

func expectPermission(t *testing.T, p *Paster, want Permission) {
	t.Helper()
	if got := p.Permission(); got != want {
		t.Errorf("Permission() = %q, want %q", got, want)
	}
}

func TestWaylandPaste(t *testing.T) {
	const text = "Grüße, 世界 👋"
	for class, terminal := range map[string]bool{"Gedit": false, "foot": true} {
		t.Run(class, func(t *testing.T) {
			d := onWayland(t, &portaltest.Desktop{})
			box := x11test.OpenTextBox(t, class, terminal)
			app := otherApp(t)
			if err := app.setText(t.Context(), "mine", false); err != nil {
				t.Fatal(err)
			}
			dir := t.TempDir()
			p := waylandPaster(t, Options{Dir: dir})
			expectPermission(t, p, PermissionUnasked)
			if res, err := p.Paste(t.Context(), "too early"); err != nil || !res.CopiedOnly {
				t.Errorf("Paste() without permission = %+v, %v, want only copied", res, err)
			}
			expectText(t, app, "too early")
			if len(d.Calls()) > 0 {
				t.Errorf("the desktop was asked in the middle of a paste: %q", d.Calls())
			}
			if err := app.setText(t.Context(), "mine", false); err != nil {
				t.Fatal(err)
			}
			if err := p.AskPermission(t.Context()); err != nil {
				t.Fatal(err)
			}
			expectPermission(t, p, PermissionGranted)
			if res, err := p.Paste(t.Context(), text); err != nil || res.CopiedOnly {
				t.Fatalf("Paste() = %+v, %v", res, err)
			}
			waitFor(t, "the text", func() bool { return box.Text() == text })
			if err := p.PressEnter(t.Context()); err != nil {
				t.Fatal(err)
			}
			waitFor(t, "a new line", func() bool { return box.Text() == text+"\n" })
			waitFor(t, "the user's clipboard", func() bool {
				got, err := app.text(t.Context())
				return err == nil && got == "mine"
			})
			box.SelectAll()
			if got, err := p.Selection(t.Context()); err != nil || got != text+"\n" {
				t.Errorf("Selection() = %q, %v", got, err)
			}

			// The next start uses the permission from this one.
			again := waylandPaster(t, Options{Dir: dir})
			expectPermission(t, again, PermissionGranted)
			if err := again.CheckPermission(t.Context()); err != nil {
				t.Error(err)
			}
			if !slices.Contains(d.Calls(), "select types 1, persist 2, token next") {
				t.Errorf("the permission wasn't used again: %q", d.Calls())
			}
			if info, err := os.Stat(filepath.Join(dir, permissionFile)); err != nil || info.Mode().Perm() != 0o600 {
				t.Errorf("permission file = %v, %v", info, err)
			}
		})
	}
}

func TestWaylandPermissionRefused(t *testing.T) {
	tests := map[string]struct {
		desktop *portaltest.Desktop
		want    Permission
	}{
		"user says no":   {&portaltest.Desktop{Answer: 1}, PermissionDenied},
		"no key presses": {&portaltest.Desktop{NoKeyboard: true}, PermissionMissing},
		"broken":         {&portaltest.Desktop{Broken: true}, PermissionMissing},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			d := onWayland(t, tt.desktop)
			dir := t.TempDir()
			p := waylandPaster(t, Options{Dir: dir})
			if err := p.CheckPermission(t.Context()); err != nil {
				t.Error(err)
			}
			expectPermission(t, p, tt.want)
			if err := p.AskPermission(t.Context()); err != nil {
				t.Errorf("AskPermission() = %v", err)
			}
			if res, err := p.Paste(t.Context(), "text"); err != nil || !res.CopiedOnly {
				t.Errorf("Paste() = %+v, %v, want only copied", res, err)
			}
			if tt.want != PermissionDenied {
				return
			}
			before := len(d.Calls())
			again := waylandPaster(t, Options{Dir: dir})
			if err := again.CheckPermission(t.Context()); err != nil || len(d.Calls()) != before {
				t.Errorf("CheckPermission() = %v, and it asked again: %q", err, d.Calls()[before:])
			}
			if err := again.AskPermission(t.Context()); err != nil || len(d.Calls()) == before {
				t.Errorf("AskPermission() = %v, calls %q, want it to ask again", err, d.Calls()[before:])
			}
		})
	}
}

// A desktop that doesn't remember the answer is asked only once per start.
func TestWaylandForgetfulDesktop(t *testing.T) {
	d := onWayland(t, &portaltest.Desktop{Forgetful: true})
	box := x11test.OpenTextBox(t, "Gedit", false)
	p := waylandPaster(t, Options{Dir: t.TempDir()})
	if err := p.AskPermission(t.Context()); err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{"a", "ab"} {
		if _, err := p.Paste(t.Context(), want[len(want)-1:]); err != nil {
			t.Fatal(err)
		}
		waitFor(t, want, func() bool { return box.Text() == want })
	}
	asked := 0
	for _, c := range d.Calls() {
		if c == "select types 1, persist 2, token <nil>" {
			asked++
		}
	}
	if asked != 1 {
		t.Errorf("asked %d times: %q", asked, d.Calls())
	}
	d.EndSession() // the user takes it back
	waitFor(t, "the end", func() bool {
		select {
		case <-p.sys.(*waylandSystem).open.Ended():
			return true
		default:
			return false
		}
	})
	if err := p.AskPermission(t.Context()); err != nil {
		t.Error(err)
	}
	expectPermission(t, p, PermissionGranted)
}

// If the desktop wants to ask again, the text goes to the clipboard.
func TestWaylandPermissionExpired(t *testing.T) {
	onWayland(t, &portaltest.Desktop{Silent: true})
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, permissionFile), []byte(`{"token":"old"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	p := waylandPaster(t, Options{Dir: dir})
	expectPermission(t, p, PermissionGranted)
	if res, err := p.Paste(t.Context(), "text"); err != nil || !res.CopiedOnly {
		t.Errorf("Paste() = %+v, %v, want only copied", res, err)
	}
	expectText(t, otherApp(t), "text")
	expectPermission(t, p, PermissionUnasked)
}

func TestWaylandWaitsForShortcutKeys(t *testing.T) {
	onWayland(t, &portaltest.Desktop{})
	box := x11test.OpenTextBox(t, "Gedit", false)
	var held atomic.Bool
	p := waylandPaster(t, Options{Dir: t.TempDir(), KeysHeld: held.Load})
	if err := p.AskPermission(t.Context()); err != nil {
		t.Fatal(err)
	}
	held.Store(true)
	time.AfterFunc(100*time.Millisecond, func() { held.Store(false) })
	if res, err := p.Paste(t.Context(), "text"); err != nil || res.CopiedOnly || held.Load() {
		t.Fatalf("Paste() = %+v, %v, keys held: %v", res, err, held.Load())
	}
	waitFor(t, "the text", func() bool { return box.Text() == "text" })
	held.Store(true)
	if res, err := p.Paste(t.Context(), "more"); err != nil || !res.CopiedOnly {
		t.Errorf("Paste() = %+v, %v with held keys, want only copied", res, err)
	}
	if p.FocusLastApp(t.Context()) {
		t.Error("FocusLastApp() = true")
	}
}
