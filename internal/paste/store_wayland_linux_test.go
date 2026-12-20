package paste

import (
	"slices"
	"sync"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/portal/portaltest"
	"github.com/sahaniindrajit/voocl/internal/wayland/waylandtest"
)

// sharedDesktop is a Wayland desktop with its own clipboard and an app that
// pastes and copies when its keys are pressed.
type sharedDesktop struct {
	*waylandtest.Desktop
	mu       sync.Mutex
	held     map[int32]bool
	pasted   []string // what the app got, with the formats it saw
	selected string   // what the app copies on Ctrl+Insert
	terminal bool     // pastes the selected text instead
}

func onSharedDesktop(t *testing.T) *sharedDesktop {
	t.Helper()
	d := &sharedDesktop{Desktop: waylandtest.Start(t, &waylandtest.Desktop{}), held: map[int32]bool{}}
	portaltest.Start(t, &portaltest.Desktop{OnKey: d.key})
	return d
}

// key runs in the portal's goroutine, like a real app gets keys on its own.
func (d *sharedDesktop) key(code int32, down bool) {
	d.mu.Lock()
	d.held[code] = down
	shift, ctrl, terminal, selected := d.held[codeLeftShift], d.held[codeLeftCtrl], d.terminal, d.selected
	d.mu.Unlock()
	if code != codeInsert || !down {
		return
	}
	switch {
	case shift:
		sel := 0
		if terminal {
			sel = 1
		}
		text, err := d.Paste(sel, textMime)
		if err != nil {
			text = "error: " + err.Error()
		}
		d.mu.Lock()
		d.pasted = append(d.pasted, text)
		d.pasted = append(d.pasted, d.Formats(sel)...)
		d.mu.Unlock()
	case ctrl:
		d.Copy(0, waylandtest.Item{Format: textMime, Data: selected})
	}
}

func (d *sharedDesktop) got() []string {
	d.mu.Lock()
	defer d.mu.Unlock()
	return slices.Clone(d.pasted)
}

func (d *sharedDesktop) paste(t *testing.T, sel int, format string) string {
	t.Helper()
	got, err := d.Paste(sel, format)
	if err != nil {
		return "error: " + err.Error()
	}
	return got
}

func TestSharedClipboard(t *testing.T) {
	for _, terminal := range []bool{false, true} {
		d := onSharedDesktop(t)
		d.terminal = terminal
		d.Copy(0, waylandtest.Item{Format: textMime, Data: "mine"}, waylandtest.Item{Format: "text/html", Data: "<i>mine</i>"},
			waylandtest.Item{Format: "image/png", Data: "png"}, waylandtest.Item{Format: "image/bmp", Data: "bmp"})
		d.Copy(1, waylandtest.Item{Format: "text/plain", Data: "selected by the user"})
		p := waylandPaster(t, Options{Dir: t.TempDir()})
		if err := p.AskPermission(t.Context()); err != nil {
			t.Fatal(err)
		}
		if res, err := p.Paste(t.Context(), "Grüße 👋"); err != nil || res.CopiedOnly {
			t.Fatalf("Paste() = %+v, %v", res, err)
		}
		waitFor(t, "the paste", func() bool { return len(d.got()) > 0 })
		if got := d.got(); got[0] != "Grüße 👋" || !slices.Contains(got, passwordHint) {
			t.Errorf("terminal %t: the app got %q, with the formats", terminal, got)
		}
		waitFor(t, "the user's clipboard", func() bool { return d.paste(t, 0, textMime) == "mine" })
		for _, tt := range []struct {
			sel          int
			format, want string
		}{{0, "text/html", "<i>mine</i>"}, {0, "image/png", "png"}, {0, utf8Text, "mine"}, {1, textMime, "selected by the user"}} {
			if got := d.paste(t, tt.sel, tt.format); got != tt.want {
				t.Errorf("terminal %t: the user's %d in %s is %q, want %q", terminal, tt.sel, tt.format, got, tt.want)
			}
		}
		if slices.Contains(d.Formats(0), "image/bmp") || slices.Contains(d.Formats(0), passwordHint) {
			t.Errorf("terminal %t: restored formats %q", terminal, d.Formats(0))
		}
	}
}

func TestSharedClipboardSelection(t *testing.T) {
	d := onSharedDesktop(t)
	d.selected = "some words"
	d.Copy(0, waylandtest.Item{Format: textMime, Data: "mine"})
	p := waylandPaster(t, Options{Dir: t.TempDir()})
	if err := p.AskPermission(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got, err := p.Selection(t.Context()); err != nil || got != "some words" {
		t.Errorf("Selection() = %q, %v", got, err)
	}
	if got := d.paste(t, 0, textMime); got != "mine" {
		t.Errorf("the user's clipboard is %q", got)
	}
}

func TestSharedClipboardChangedMeanwhile(t *testing.T) {
	d := onSharedDesktop(t)
	d.Copy(0, waylandtest.Item{Format: textMime, Data: "mine"})
	p := waylandPaster(t, Options{Dir: t.TempDir()})
	if err := p.AskPermission(t.Context()); err != nil {
		t.Fatal(err)
	}
	if _, err := p.Paste(t.Context(), "dictated"); err != nil {
		t.Fatal(err)
	}
	seq := p.sys.sequence()
	d.Copy(0, waylandtest.Item{Format: textMime, Data: "copied meanwhile"})
	waitFor(t, "the news", func() bool { return p.sys.sequence() != seq })
	p.Close(t.Context()) // would restore now
	if got := d.paste(t, 0, textMime); got != "copied meanwhile" {
		t.Errorf("the clipboard is %q", got)
	}
}

func TestSharedClipboardCopy(t *testing.T) {
	d := onSharedDesktop(t)
	p := waylandPaster(t, Options{Dir: t.TempDir()})
	if res, err := p.Paste(t.Context(), "only copied"); err != nil || !res.CopiedOnly {
		t.Fatalf("Paste() without permission = %+v, %v", res, err)
	}
	if got := d.paste(t, 0, textMime); got != "only copied" || slices.Contains(d.Formats(0), passwordHint) {
		t.Errorf("the clipboard is %q in %q", got, d.Formats(0))
	}
}
