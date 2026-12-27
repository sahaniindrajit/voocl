package wayland

import (
	"errors"
	"log/slog"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/wayland/waylandtest"
)

const text = "text/plain;charset=utf-8"

func open(t *testing.T) *Clipboard {
	t.Helper()
	c, err := Connect(t.Context(), slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(c.Close)
	b, err := c.Clipboard(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func eventually(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for end := time.Now().Add(5 * time.Second); !ok(); time.Sleep(time.Millisecond) {
		if time.Now().After(end) {
			t.Fatalf("%s didn't happen", what)
		}
	}
}

func TestReadWhatAppsCopied(t *testing.T) {
	d := waylandtest.Start(t, &waylandtest.Desktop{})
	d.Copy(0, waylandtest.Item{Format: text, Data: "Hello"}, waylandtest.Item{Format: "text/html", Data: "<b>Hello</b>"})
	d.Copy(1, waylandtest.Item{Format: text, Data: "selected"})
	b := open(t)
	if got := b.Formats(Copied); !slices.Equal(got, []string{text, "text/html"}) {
		t.Errorf("Formats() = %q", got)
	}
	for _, tt := range []struct {
		sel          Selection
		format, want string
	}{{Copied, text, "Hello"}, {Copied, "text/html", "<b>Hello</b>"}, {Selected, text, "selected"}} {
		if got, err := b.Read(t.Context(), tt.sel, tt.format, 100); err != nil || string(got) != tt.want {
			t.Errorf("Read(%d, %s) = %q, %v, want %q", tt.sel, tt.format, got, err, tt.want)
		}
	}
	if _, err := b.Read(t.Context(), Copied, "image/png", 100); !errors.Is(err, ErrNoFormat) {
		t.Errorf("Read() of a missing format: %v", err)
	}
	if _, err := b.Read(t.Context(), Copied, text, 3); !errors.Is(err, ErrTooLarge) {
		t.Errorf("Read() over the limit: %v", err)
	}

	d.Copy(0, waylandtest.Item{Format: text, Data: "Again"})
	eventually(t, "the new contents", func() bool { return slices.Equal(b.Formats(Copied), []string{text}) })
	if got, err := b.Read(t.Context(), Copied, text, 100); string(got) != "Again" {
		t.Errorf("Read() = %q, %v after copying again", got, err)
	}
}

func TestAppsPasteWhatVooclCopied(t *testing.T) {
	d := waylandtest.Start(t, &waylandtest.Desktop{})
	b := open(t)
	big := strings.Repeat("x", 1<<20) // more than a pipe holds
	if err := b.Offer(t.Context(), Copied, []Item{{text, []byte(big)}, {"text/plain", []byte("plain")}}); err != nil {
		t.Fatal(err)
	}
	if err := b.Offer(t.Context(), Selected, []Item{{text, []byte("selected")}}); err != nil {
		t.Fatal(err)
	}
	eventually(t, "the offers", func() bool { return len(d.Formats(0)) == 2 && len(d.Formats(1)) == 1 })
	for _, tt := range []struct {
		sel          int
		format, want string
	}{{0, text, big}, {0, "text/plain", "plain"}, {1, text, "selected"}} {
		if got, err := d.Paste(tt.sel, tt.format); err != nil || got != tt.want {
			t.Errorf("Paste(%d, %s) = %d bytes, %v", tt.sel, tt.format, len(got), err)
		}
	}
	if got, ok := b.Own(Copied); !ok || len(got) != 2 {
		t.Errorf("Own() = %d items, %t", len(got), ok)
	}
	if got, err := b.Read(t.Context(), Copied, "text/plain", 100); string(got) != "plain" {
		t.Errorf("Read() of its own = %q, %v", got, err)
	}

	if err := b.Offer(t.Context(), Copied, nil); err != nil {
		t.Fatal(err)
	}
	eventually(t, "the empty clipboard", func() bool { return d.Formats(0) == nil })
}

func TestCountsChanges(t *testing.T) {
	d := waylandtest.Start(t, &waylandtest.Desktop{})
	b := open(t)
	before := b.Changes()
	if err := b.Offer(t.Context(), Copied, []Item{{text, []byte("ours")}}); err != nil {
		t.Fatal(err)
	}
	ours := b.Changes()
	if ours == before {
		t.Error("offering doesn't count")
	}
	if err := b.Offer(t.Context(), Selected, []Item{{text, []byte("ours")}}); err != nil {
		t.Fatal(err)
	}
	eventually(t, "the offer", func() bool { return len(d.Formats(0)) == 1 && len(d.Formats(1)) == 1 })
	if b.Changes() != ours {
		t.Error("the desktop's confirmation or the selected text counts")
	}
	d.Copy(0, waylandtest.Item{Format: text, Data: "theirs"})
	eventually(t, "the change", func() bool { return b.Changes() != ours })
	eventually(t, "the loss", func() bool { _, ok := b.Own(Copied); return !ok })
	if _, ok := b.Own(Selected); !ok {
		t.Error("the selected text is gone too")
	}
}

func TestCanceledTwice(t *testing.T) {
	waylandtest.Start(t, &waylandtest.Desktop{CancelTwice: true})
	b := open(t)
	for _, s := range []string{"dictated", "restored", "dictated again"} {
		for _, sel := range []Selection{Copied, Selected} {
			if err := b.Offer(t.Context(), sel, []Item{{text, []byte(s)}}); err != nil {
				t.Fatalf("Offer(%d, %q) = %v", sel, s, err)
			}
		}
	}
	// The answer to the last cancellation may still be on its way.
	if err := b.conn.Roundtrip(t.Context()); err != nil {
		t.Errorf("the connection ended: %v", err)
	}
}

func TestDesktops(t *testing.T) {
	for _, tt := range []struct {
		desktop *waylandtest.Desktop
		err     error
		primary bool
	}{
		{&waylandtest.Desktop{}, nil, true},
		{&waylandtest.Desktop{Manager: "zwlr_data_control_manager_v1"}, nil, true},
		{&waylandtest.Desktop{Manager: "zwlr_data_control_manager_v1", ManagerVersion: 1}, nil, false},
		{&waylandtest.Desktop{Manager: "none"}, ErrUnsupported, false},
	} {
		d := waylandtest.Start(t, tt.desktop)
		c, err := Connect(t.Context(), slog.New(slog.DiscardHandler))
		if err != nil {
			t.Fatal(err)
		}
		b, err := c.Clipboard(t.Context())
		if !errors.Is(err, tt.err) || err == nil && b.HasPrimary() != tt.primary {
			t.Errorf("%s v%d: Clipboard() = %v", d.Manager, d.ManagerVersion, err)
		}
		if err == nil {
			if err := b.Offer(t.Context(), Selected, []Item{{text, []byte("x")}}); err != nil {
				t.Errorf("%s v%d: Offer(Selected) = %v", d.Manager, d.ManagerVersion, err)
			}
			b.Close()
		}
		c.Close()
		d.Stop()
	}
}

func TestNoDisplay(t *testing.T) {
	t.Setenv("WAYLAND_DISPLAY", "")
	if _, err := Connect(t.Context(), slog.New(slog.DiscardHandler)); !errors.Is(err, ErrNoDisplay) {
		t.Errorf("Connect() = %v", err)
	}
	t.Setenv("WAYLAND_DISPLAY", "wayland-gone")
	t.Setenv("XDG_RUNTIME_DIR", t.TempDir())
	if _, err := Connect(t.Context(), slog.New(slog.DiscardHandler)); err == nil {
		t.Error("Connect() to nothing works")
	}
}

func TestDisplayEnds(t *testing.T) {
	d := waylandtest.Start(t, &waylandtest.Desktop{})
	b := open(t)
	d.Stop()
	select {
	case <-b.conn.Done():
	case <-time.After(5 * time.Second):
		t.Fatal("the connection doesn't end")
	}
	if err := b.Offer(t.Context(), Copied, []Item{{text, []byte("x")}}); !errors.Is(err, ErrClosed) {
		t.Errorf("Offer() after the end = %v", err)
	}
}
