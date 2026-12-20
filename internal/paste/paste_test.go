package paste

import (
	"context"
	"errors"
	"log/slog"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
)

var errFake = errors.New("fake failure")

// fakeSystem is an in-memory clipboard and keyboard. focused records what
// Ctrl+V put into the focused app.
type fakeSystem struct {
	selected   string // in the focused app
	lastApp    bool   // there's another app to switch to
	blocked    string // why the focused window can't be pasted into
	clipboard  string
	temporary  bool
	seq        uint32
	heldPolls  int // how many more times modifiers are reported as held
	released   bool
	focused    []string
	saveErr    error
	setErr     error
	pasteErr   error
	releaseErr error
}

func (f *fakeSystem) canPaste() (bool, string)               { return f.blocked == "", f.blocked }
func (f *fakeSystem) save(context.Context) (snapshot, error) { return f.clipboard, f.saveErr }
func (f *fakeSystem) sequence() uint32                       { return f.seq }

func (f *fakeSystem) setText(_ context.Context, text string, temporary bool) error {
	if f.setErr != nil {
		return f.setErr
	}
	f.clipboard, f.temporary = text, temporary
	f.seq++
	return nil
}

func (f *fakeSystem) restore(_ context.Context, s snapshot) error {
	f.clipboard, _ = s.(string)
	f.seq++
	return nil
}

func (f *fakeSystem) modifiersHeld() bool {
	if f.released || f.heldPolls == 0 {
		return false
	}
	f.heldPolls--
	return true
}

func (f *fakeSystem) releaseModifiers() error {
	f.released = true
	return f.releaseErr
}

func (f *fakeSystem) close(context.Context) {}

func (f *fakeSystem) focusLastApp() bool {
	if f.lastApp {
		f.blocked = ""
	}
	return f.lastApp
}

func (f *fakeSystem) sendPaste() error {
	if f.pasteErr != nil {
		return f.pasteErr
	}
	f.focused = append(f.focused, f.clipboard)
	return nil
}

func (f *fakeSystem) text(context.Context) (string, error) { return f.clipboard, nil }

func (f *fakeSystem) sendCopy() error {
	if f.pasteErr == nil && f.selected != "" {
		f.clipboard = f.selected
		f.seq++
	}
	return f.pasteErr
}

func (f *fakeSystem) sendEnter() error {
	f.focused = append(f.focused, "\n")
	return f.pasteErr
}

func newTestPaster(f *fakeSystem) (*Paster, *clock.Fake) {
	c := clock.NewFake(time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC))
	return &Paster{
		sys: f, clock: c, log: slog.New(slog.DiscardHandler),
		sleep: func(ctx context.Context, _ time.Duration) error { return ctx.Err() },
	}, c
}

func TestPasteRestoresClipboard(t *testing.T) {
	f := &fakeSystem{clipboard: "mine"}
	p, c := newTestPaster(f)
	res, err := p.Paste(t.Context(), "hello")
	if err != nil || res.CopiedOnly {
		t.Fatalf("Paste() = %+v, %v", res, err)
	}
	if len(f.focused) != 1 || f.focused[0] != "hello" {
		t.Errorf("pasted %q, want hello", f.focused)
	}
	if !f.temporary {
		t.Error("the text would show up in clipboard history")
	}
	c.Advance(restoreDelay - time.Millisecond)
	if f.clipboard != "hello" {
		t.Errorf("clipboard = %q before the delay, want the pasted text", f.clipboard)
	}
	c.Advance(time.Millisecond)
	if f.clipboard != "mine" {
		t.Errorf("clipboard = %q, want it restored", f.clipboard)
	}
}

func TestPasteFallsBackToClipboard(t *testing.T) {
	tests := []struct {
		name string
		sys  fakeSystem
	}{
		{"no usable window", fakeSystem{blocked: "elevated"}},
		{"input blocked", fakeSystem{pasteErr: errFake}},
		{"stuck modifier", fakeSystem{heldPolls: 1000, releaseErr: errFake}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			f := &tt.sys
			f.clipboard = "mine"
			p, c := newTestPaster(f)
			res, err := p.Paste(t.Context(), "hello")
			if err != nil || !res.CopiedOnly {
				t.Fatalf("Paste() = %+v, %v, want CopiedOnly", res, err)
			}
			c.Advance(time.Minute)
			if f.clipboard != "hello" || f.temporary {
				t.Errorf("clipboard = %q (temporary %v), want the text to stay", f.clipboard, f.temporary)
			}
			if len(f.focused) != 0 {
				t.Errorf("pasted %q, want nothing", f.focused)
			}
		})
	}
}

func TestPasteKeepsNewerClipboard(t *testing.T) {
	f := &fakeSystem{clipboard: "mine"}
	p, c := newTestPaster(f)
	if _, err := p.Paste(t.Context(), "hello"); err != nil {
		t.Fatal(err)
	}
	f.clipboard = "copied by the user"
	f.seq++
	c.Advance(time.Minute)
	if f.clipboard != "copied by the user" {
		t.Errorf("clipboard = %q, want the user's newer copy", f.clipboard)
	}
}

func TestPasteTwiceRestoresTheOriginal(t *testing.T) {
	f := &fakeSystem{clipboard: "mine"}
	p, c := newTestPaster(f)
	for _, text := range []string{"one", "two"} {
		if _, err := p.Paste(t.Context(), text); err != nil {
			t.Fatal(err)
		}
		c.Advance(restoreDelay / 2)
	}
	if f.clipboard != "two" {
		t.Errorf("clipboard = %q, want the first restore canceled", f.clipboard)
	}
	c.Advance(restoreDelay)
	if f.clipboard != "mine" {
		t.Errorf("clipboard = %q, want the original", f.clipboard)
	}
}

func TestPasteWaitsForModifiers(t *testing.T) {
	tests := []struct {
		name         string
		heldPolls    int
		wantReleased bool
	}{
		{"not held", 0, false},
		{"released in time", 20, false},
		{"held too long", 1000, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			f := &fakeSystem{heldPolls: tt.heldPolls}
			p, _ := newTestPaster(f)
			if res, err := p.Paste(t.Context(), "hello"); err != nil || res.CopiedOnly {
				t.Fatalf("Paste() = %+v, %v", res, err)
			}
			if f.released != tt.wantReleased {
				t.Errorf("released for the user = %v, want %v", f.released, tt.wantReleased)
			}
			if len(f.focused) != 1 {
				t.Errorf("pasted %d times, want 1", len(f.focused))
			}
		})
	}
}

func TestPasteErrors(t *testing.T) {
	f := &fakeSystem{setErr: errFake}
	p, _ := newTestPaster(f)
	if _, err := p.Paste(t.Context(), "hello"); !errors.Is(err, errFake) {
		t.Errorf("Paste() = %v, want the clipboard error", err)
	}
	if err := p.Copy(t.Context(), "hello"); !errors.Is(err, errFake) {
		t.Errorf("Copy() = %v, want the clipboard error", err)
	}
}

func TestPasteWithoutSnapshotDoesNotRestore(t *testing.T) {
	f := &fakeSystem{clipboard: "mine", saveErr: errFake}
	p, c := newTestPaster(f)
	if res, err := p.Paste(t.Context(), "hello"); err != nil || res.CopiedOnly {
		t.Fatalf("Paste() = %+v, %v", res, err)
	}
	c.Advance(time.Minute)
	if f.clipboard != "hello" {
		t.Errorf("clipboard = %q, want the text left alone", f.clipboard)
	}
}

func TestCopyCancelsRestore(t *testing.T) {
	f := &fakeSystem{clipboard: "mine"}
	p, c := newTestPaster(f)
	if _, err := p.Paste(t.Context(), "one"); err != nil {
		t.Fatal(err)
	}
	if err := p.Copy(t.Context(), "two"); err != nil {
		t.Fatal(err)
	}
	c.Advance(time.Minute)
	if f.clipboard != "two" || f.temporary {
		t.Errorf("clipboard = %q (temporary %v), want the copied text", f.clipboard, f.temporary)
	}
}

func TestCloseRestoresImmediately(t *testing.T) {
	f := &fakeSystem{clipboard: "mine"}
	p, _ := newTestPaster(f)
	p.Close(t.Context()) // nothing pending
	if _, err := p.Paste(t.Context(), "hello"); err != nil {
		t.Fatal(err)
	}
	p.Close(t.Context())
	if f.clipboard != "mine" {
		t.Errorf("clipboard = %q after Close, want it restored", f.clipboard)
	}
}

func TestFocusLastApp(t *testing.T) {
	for _, hasApp := range []bool{true, false} {
		sys := &fakeSystem{blocked: "our own window", lastApp: hasApp}
		p := &Paster{sys: sys, clock: clock.NewFake(time.Unix(0, 0)), log: slog.New(slog.DiscardHandler), sleep: func(context.Context, time.Duration) error { return nil }}
		if got := p.FocusLastApp(t.Context()); got != hasApp {
			t.Errorf("FocusLastApp() = %v, want %v", got, hasApp)
		}
	}
}

func TestPressEnter(t *testing.T) {
	f := &fakeSystem{heldPolls: 3}
	p, _ := newTestPaster(f)
	if err := p.PressEnter(t.Context()); err != nil || len(f.focused) != 1 || f.heldPolls != 0 {
		t.Errorf("PressEnter() = %v, sent %q with %d polls left", err, f.focused, f.heldPolls)
	}
	for name, f := range map[string]*fakeSystem{
		"no usable window": {blocked: "desktop or taskbar is focused"},
		"stuck modifier":   {heldPolls: 1000, releaseErr: errFake},
	} {
		p, _ := newTestPaster(f)
		if err := p.PressEnter(t.Context()); err == nil || len(f.focused) != 0 {
			t.Errorf("%s: PressEnter() = %v, sent %q", name, err, f.focused)
		}
	}
}
