package paste

import (
	"bytes"
	"context"
	"runtime"
	"strings"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/win32"
)

const (
	wsOverlappedWindow = 0x00CF0000
	wsVisible          = 0x10000000
	esMultiline        = 0x0004
	wmGetText          = 0x000D
	wmQuit             = 0x0012
)

var (
	procCreateWindowEx      = user32.NewProc("CreateWindowExW")
	procDestroyWindow       = user32.NewProc("DestroyWindow")
	procSetForegroundWindow = user32.NewProc("SetForegroundWindow")
	procSetFocus            = user32.NewProc("SetFocus")
	procGetMessage          = user32.NewProc("GetMessageW")
	procTranslateMessage    = user32.NewProc("TranslateMessage")
	procDispatchMessage     = user32.NewProc("DispatchMessageW")
	procSendMessage         = user32.NewProc("SendMessageW")
	procPostThreadMessage   = user32.NewProc("PostThreadMessageW")
)

// openTextBox shows a focused top-level text box, like a tiny Notepad, and
// returns its window.
func openTextBox(t *testing.T) uintptr {
	t.Helper()
	type opened struct {
		hwnd   uintptr
		thread uint32
		err    error
	}
	ready, closed := make(chan opened, 1), make(chan struct{})
	go func() {
		defer close(closed)
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		class, _ := windows.UTF16PtrFromString("EDIT")
		hwnd, _, err := procCreateWindowEx.Call(0, uintptr(unsafe.Pointer(class)), 0,
			wsOverlappedWindow|wsVisible|esMultiline, 100, 100, 400, 200, 0, 0, 0, 0)
		if hwnd != 0 {
			_, _, _ = procSetForegroundWindow.Call(hwnd)
			_, _, _ = procSetFocus.Call(hwnd)
		}
		ready <- opened{hwnd, windows.GetCurrentThreadId(), err}
		var msg [64]byte // larger than MSG
		for {
			r, _, _ := procGetMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
			if int32(r) <= 0 {
				break
			}
			_, _, _ = procTranslateMessage.Call(uintptr(unsafe.Pointer(&msg)))
			_, _, _ = procDispatchMessage.Call(uintptr(unsafe.Pointer(&msg)))
		}
		_, _, _ = procDestroyWindow.Call(hwnd)
	}()
	o := <-ready
	if o.hwnd == 0 {
		t.Fatalf("create text box: %v", o.err)
	}
	t.Cleanup(func() {
		_, _, _ = procPostThreadMessage.Call(uintptr(o.thread), wmQuit, 0, 0)
		<-closed
	})
	deadline := time.Now().Add(5 * time.Second)
	for uintptr(windows.GetForegroundWindow()) != o.hwnd {
		if time.Now().After(deadline) {
			t.Skipf("the text box can't get focus here; %q has it", className(windows.GetForegroundWindow()))
		}
		// Windows only lets the process that got the last input take focus.
		_ = win32.SendKeys(win32.Press(win32.VKMask)...)
		_, _, _ = procSetForegroundWindow.Call(o.hwnd)
		time.Sleep(50 * time.Millisecond)
	}
	return o.hwnd
}

func windowText(hwnd uintptr) string {
	var buf [4096]uint16
	_, _, _ = procSendMessage.Call(hwnd, wmGetText, uintptr(len(buf)), uintptr(unsafe.Pointer(&buf[0])))
	return windows.UTF16ToString(buf[:])
}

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
	sys, err := newSystem()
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
	hwnd := openTextBox(t)
	p, err := New(Options{Clock: clock.Real()})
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
	waitFor(t, "the text to arrive", func() bool { return strings.Contains(windowText(hwnd), text) })
	waitFor(t, "the clipboard to be restored", func() bool { return clipboardText(t) == "mine" })
	if got := windowText(hwnd); got != text {
		t.Errorf("text box = %q, want %q", got, text)
	}
}

func TestPasteWhileShortcutIsHeld(t *testing.T) {
	hwnd := openTextBox(t)
	p, err := New(Options{Clock: clock.Real()})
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
	waitFor(t, "the text to arrive", func() bool { return windowText(hwnd) == "held" })
	p.Close(t.Context())
}
