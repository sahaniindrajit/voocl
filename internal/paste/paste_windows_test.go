package paste

import (
	"bytes"
	"context"
	"errors"
	"log/slog"
	"os"
	"strings"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/win32"
	"github.com/sahaniindrajit/voocl/internal/win32/wintest"
)

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(5 * time.Second); !ok(); time.Sleep(10 * time.Millisecond) {
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for %s", what)
		}
	}
}

func realSystem(t *testing.T) *winSystem {
	t.Helper()
	sys, err := newSystem(t.Context(), slog.New(slog.DiscardHandler))
	if err != nil {
		t.Fatal(err)
	}
	return sys.(*winSystem)
}

func clipboardText(t *testing.T) string {
	t.Helper()
	var text string
	err := withClipboard(context.Background(), func() error {
		data, _ := readFormat(cfUnicodeText, maxSnapshot)
		if len(data) >= 2 {
			text = windows.UTF16ToString(unsafe.Slice((*uint16)(unsafe.Pointer(&data[0])), len(data)/2))
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	return text
}

func TestClipboardRoundTrip(t *testing.T) {
	wintest.LockDesktop(t)
	s := realSystem(t)
	name, _ := windows.UTF16PtrFromString("HTML Format")
	html, _, _ := procRegisterClipboardFormat.Call(uintptr(unsafe.Pointer(name)))
	want := []clipboardItem{
		{cfUnicodeText, []byte("h\x00i\x00\x00\x00")},
		{uint32(html), []byte("<b>hi</b>\x00")},
	}
	if err := setClipboard(t.Context(), want); err != nil {
		t.Fatalf("setClipboard() = %v", err)
	}
	snap, err := s.save(t.Context())
	if err != nil {
		t.Fatalf("save() = %v", err)
	}
	const text = "Grüße, 世界 🎤\r\nsecond line"
	if err := s.setText(t.Context(), text, true); err != nil {
		t.Fatalf("setText() = %v", err)
	}
	if got := clipboardText(t); got != text {
		t.Errorf("clipboard = %q, want %q", got, text)
	}
	if err := s.restore(t.Context(), snap); err != nil {
		t.Fatalf("restore() = %v", err)
	}
	again, err := s.save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	for _, w := range want {
		found := false
		for _, it := range again.([]clipboardItem) {
			// Global memory can be rounded up, so compare the start.
			found = found || it.format == w.format && bytes.HasPrefix(it.data, w.data)
		}
		if !found {
			t.Errorf("format %d wasn't restored", w.format)
		}
	}
}

func TestPasteIntoRealWindow(t *testing.T) {
	wintest.LockDesktop(t)
	hwnd := wintest.OpenTextBox(t)
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	if err := p.sys.setText(t.Context(), "mine", false); err != nil {
		t.Fatal(err)
	}
	const text = "Hello from Voocl, 世界 🎤."
	res, err := p.Paste(t.Context(), text)
	if err != nil || res.CopiedOnly {
		t.Fatalf("Paste() = %+v, %v", res, err)
	}
	waitFor(t, "the text to arrive", func() bool { return strings.Contains(wintest.Text(hwnd), text) })
	waitFor(t, "the clipboard to be restored", func() bool { return clipboardText(t) == "mine" })
	if got := wintest.Text(hwnd); got != text {
		t.Errorf("text box = %q, want %q", got, text)
	}
}

func TestSelectionOfRealWindow(t *testing.T) {
	wintest.LockDesktop(t)
	hwnd := wintest.OpenTextBox(t)
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	defer p.Close(t.Context())
	if err := p.sys.setText(t.Context(), "mine", false); err != nil {
		t.Fatal(err)
	}
	if _, err := p.Paste(t.Context(), "Längerer Text\nund mehr"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the text", func() bool { return strings.HasSuffix(wintest.Text(hwnd), "mehr") })
	if got, err := p.Selection(t.Context()); !errors.Is(err, ErrNoSelection) {
		t.Errorf("Selection() = %q, %v, want ErrNoSelection", got, err)
	}
	wintest.SelectAll(hwnd)
	if got, err := p.Selection(t.Context()); err != nil || got != "Längerer Text\nund mehr" {
		t.Errorf("Selection() = %q, %v", got, err)
	}
	if got := clipboardText(t); got != "mine" {
		t.Errorf("clipboard = %q, want mine", got)
	}
	// Pasting replaces what's selected.
	if _, err := p.Paste(t.Context(), "Kurz"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the new text", func() bool { return wintest.Text(hwnd) == "Kurz" })
}

func TestPasteLineBreaks(t *testing.T) {
	wintest.LockDesktop(t)
	hwnd := wintest.OpenTextBox(t)
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	defer p.Close(t.Context())
	if _, err := p.Paste(t.Context(), "1. one\n2. two\r\n3. three"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "all lines", func() bool { return wintest.Text(hwnd) == "1. one\r\n2. two\r\n3. three" })
}

func TestPressEnterInRealWindow(t *testing.T) {
	wintest.LockDesktop(t)
	hwnd := wintest.OpenTextBox(t)
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	defer p.Close(t.Context())
	if _, err := p.Paste(t.Context(), "one"); err != nil {
		t.Fatal(err)
	}
	if err := p.PressEnter(t.Context()); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the line break after the text", func() bool { return wintest.Text(hwnd) == "one\r\n" })
}

func TestPasteWhileShortcutIsHeld(t *testing.T) {
	wintest.LockDesktop(t)
	hwnd := wintest.OpenTextBox(t)
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	if err := win32.SimulateUserKeys(win32.KeyEvent{VK: win32.VKLShift}, win32.KeyEvent{VK: win32.VKLAlt}); err != nil {
		t.Fatal(err)
	}
	time.AfterFunc(150*time.Millisecond, func() {
		_ = win32.SimulateUserKeys(win32.KeyEvent{VK: win32.VKLShift, Up: true}, win32.KeyEvent{VK: win32.VKLAlt, Up: true})
	})
	if res, err := p.Paste(t.Context(), "held"); err != nil || res.CopiedOnly {
		t.Fatalf("Paste() = %+v, %v", res, err)
	}
	waitFor(t, "the text to arrive", func() bool { return wintest.Text(hwnd) == "held" })
	p.Close(t.Context())
}

func TestFocusLastAppSwitchesBack(t *testing.T) {
	wintest.LockDesktop(t)
	other := wintest.StartTextBoxProcess(t)
	own := wintest.OpenTextBox(t)
	p, err := New(t.Context(), Options{Clock: clock.Real()})
	if err != nil {
		t.Fatal(err)
	}
	if got := uintptr(windows.GetForegroundWindow()); got != own {
		t.Fatalf("foreground window is %#x, want our own %#x", got, own)
	}
	if !p.FocusLastApp(t.Context()) {
		t.Fatal("FocusLastApp() = false")
	}
	if got := uintptr(windows.GetForegroundWindow()); got != other {
		t.Errorf("foreground window is %#x, want the other app's %#x", got, other)
	}
	if _, err := p.Paste(t.Context(), "back again"); err != nil {
		t.Fatal(err)
	}
	waitFor(t, "the text in the other app", func() bool { return wintest.Text(other) == "back again" })
	p.Close(t.Context())
}

func TestMain(m *testing.M) {
	if wintest.IsTextBoxProcess() {
		wintest.RunTextBoxProcess()
		return
	}
	os.Exit(m.Run())
}
