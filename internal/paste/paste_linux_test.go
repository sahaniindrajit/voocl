package paste

import (
	"bytes"
	"errors"
	"log/slog"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/x11"
	"github.com/sahaniindrajit/voocl/internal/x11/x11test"
)

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); !ok(); time.Sleep(5 * time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

// otherApp is a second program that uses the clipboard.
func otherApp(t *testing.T) *x11System {
	t.Helper()
	sys, err := newSystem(t.Context(), slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { sys.close(t.Context()) })
	return sys.(*x11System)
}

func realPaster(t *testing.T) *Paster {
	t.Helper()
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { p.Close(t.Context()) })
	return p
}

func expectText(t *testing.T, s *x11System, want string) {
	t.Helper()
	if got, err := s.text(t.Context()); err != nil || got != want {
		t.Errorf("clipboard = %.40q, %v, want %.40q", got, err, want)
	}
}

func TestPasteIntoApps(t *testing.T) {
	const text = "Grüße, 世界 👋\nzweite Zeile"
	for _, tt := range []struct {
		class    string
		terminal bool
	}{{"Gedit", false}, {"Gnome-terminal", true}, {"XTerm", true}} {
		t.Run(tt.class, func(t *testing.T) {
			x11test.Start(t)
			box := x11test.OpenTextBox(t, tt.class, tt.terminal)
			app := otherApp(t)
			if err := app.setText(t.Context(), "mine", false); err != nil {
				t.Fatal(err)
			}
			p := realPaster(t)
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
		})
	}
}

func TestPasteWaitsForShortcutKeys(t *testing.T) {
	user := x11test.Start(t)
	box := x11test.OpenTextBox(t, "Gedit", false)
	p := realPaster(t)
	x11test.Press(t, user, x11.SymControlL, x11.SymAltL)
	go func() {
		time.Sleep(100 * time.Millisecond)
		x11test.Release(t, user, x11.SymControlL, x11.SymAltL)
	}()
	if _, err := p.Paste(t.Context(), "text"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the text", func() bool { return box.Text() == "text" })

	// A key that's stuck is released for the user.
	x11test.Press(t, user, x11.SymAltL)
	if _, err := p.Paste(t.Context(), " more"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "more text", func() bool { return box.Text() == "text more" })
}

func TestPasteWithoutApp(t *testing.T) {
	x11test.Start(t)
	app := otherApp(t)
	res, err := realPaster(t).Paste(t.Context(), "text")
	if err != nil || !res.CopiedOnly {
		t.Errorf("Paste() = %+v, %v, want only copied", res, err)
	}
	expectText(t, app, "text")
}

func TestSelectionOfRealWindow(t *testing.T) {
	x11test.Start(t)
	box := x11test.OpenTextBox(t, "Gedit", false)
	app := otherApp(t)
	if err := app.setText(t.Context(), "mine", false); err != nil {
		t.Fatal(err)
	}
	p := realPaster(t)
	if _, err := p.Paste(t.Context(), "old text"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the text", func() bool { return box.Text() == "old text" })
	if got, err := p.Selection(t.Context()); !errors.Is(err, ErrNoSelection) {
		t.Errorf("Selection() = %q, %v, want ErrNoSelection", got, err)
	}
	expectText(t, app, "mine")
	box.SelectAll()
	if got, err := p.Selection(t.Context()); err != nil || got != "old text" {
		t.Errorf("Selection() = %q, %v", got, err)
	}
	expectText(t, app, "mine")
	if _, err := p.Paste(t.Context(), "new"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the new text", func() bool { return box.Text() == "new" })
}

func TestClipboardKeepsLargeContents(t *testing.T) {
	x11test.Start(t)
	app, ours, third := otherApp(t), otherApp(t), otherApp(t)
	png := bytes.Repeat([]byte("picture "), 300_000) // sent in pieces
	kind, err := app.conn.Atom("image/png")
	if err != nil {
		t.Fatal(err)
	}
	list, err := app.conn.Atom("text/uri-list")
	if err != nil {
		t.Fatal(err)
	}
	want := []item{{"text/uri-list", list, 8, []byte("file:///a")}, {"image/png", kind, 8, png}}
	if err := app.clip.offer(selClipboard, want); err != nil {
		t.Fatal(err)
	}
	saved, err := ours.save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(saved, want) {
		t.Fatalf("saved %d formats, not the two that were there", len(saved.([]item)))
	}
	before := third.sequence()
	if err := ours.setText(t.Context(), "dictation", true); err != nil {
		t.Fatal(err)
	}
	expectText(t, third, "dictation")
	if hint, err := third.clip.read(t.Context(), selClipboard, passwordHint); err != nil || string(hint.data) != "secret" {
		t.Errorf("hint for clipboard managers = %q, %v", hint.data, err)
	}
	waitFor(t, "a change", func() bool { return third.sequence() != before })
	if err := ours.restore(t.Context(), saved); err != nil {
		t.Fatal(err)
	}
	if got, err := third.clip.read(t.Context(), selClipboard, "image/png"); err != nil || !bytes.Equal(got.data, png) {
		t.Errorf("restored picture has %d bytes, %v, want %d", len(got.data), err, len(png))
	}
	expectText(t, third, "")
}

func TestClipboardWithoutOwner(t *testing.T) {
	x11test.Start(t)
	ours, other := otherApp(t), otherApp(t)
	saved, err := ours.save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := ours.setText(t.Context(), "dictation", true); err != nil {
		t.Fatal(err)
	}
	if err := ours.restore(t.Context(), saved); err != nil {
		t.Fatal(err)
	}
	expectText(t, other, "")
}

func TestClipboardLatin1(t *testing.T) {
	x11test.Start(t)
	ours, other := otherApp(t), otherApp(t)
	if err := ours.setText(t.Context(), "Größe 世", false); err != nil {
		t.Fatal(err)
	}
	if got, err := other.clip.read(t.Context(), selClipboard, "STRING"); err != nil || string(got.data) != "Gr\xf6\xdfe ?" {
		t.Errorf("STRING = %q, %v", got.data, err)
	}
}

func TestWorthKeeping(t *testing.T) {
	tests := map[string]string{
		"TARGETS STRING UTF8_STRING text/html text/plain;charset=utf-8 TIMESTAMP": "UTF8_STRING text/html",
		"image/bmp image/png image/jpeg":                                          "image/png",
		"image/tiff image/jpeg":                                                   "image/tiff",
		"STRING TEXT":                                                             "STRING TEXT",
		"x-special/gnome-copied-files text/uri-list UTF8_STRING":                  "UTF8_STRING text/uri-list x-special/gnome-copied-files",
	}
	for formats, want := range tests {
		if got := strings.Join(worthKeeping(strings.Fields(formats)), " "); got != want {
			t.Errorf("worthKeeping(%s) = %s, want %s", formats, got, want)
		}
	}
}
