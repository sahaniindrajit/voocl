// Package wintest opens real windows for tests.
package wintest

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"runtime"
	"strconv"
	"strings"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/win32"
)

const (
	wsOverlappedWindow = 0x00CF0000
	wsVisible          = 0x10000000
	esMultiline        = 0x0004
	wmGetText          = 0x000D
	wmQuit             = 0x0012
	emSetSel           = 0x00B1
)

var (
	user32                  = windows.NewLazySystemDLL("user32.dll")
	procCreateWindowEx      = user32.NewProc("CreateWindowExW")
	procDestroyWindow       = user32.NewProc("DestroyWindow")
	procSetForegroundWindow = user32.NewProc("SetForegroundWindow")
	procSetFocus            = user32.NewProc("SetFocus")
	procGetMessage          = user32.NewProc("GetMessageW")
	procTranslateMessage    = user32.NewProc("TranslateMessage")
	procDispatchMessage     = user32.NewProc("DispatchMessageW")
	procSendMessage         = user32.NewProc("SendMessageW")
	procPostThreadMessage   = user32.NewProc("PostThreadMessageW")
	procSendInput           = user32.NewProc("SendInput")
)

// OpenTextBox shows a focused top-level text box, like a tiny Notepad, and
// returns its window. The test is skipped if it can't get the focus.
func OpenTextBox(t testing.TB) uintptr {
	t.Helper()
	type opened struct {
		hwnd   uintptr
		thread uint32
		err    error
	}
	ready, closed := make(chan opened, 1), make(chan struct{})
	go func() {
		defer close(closed)
		runTextBox(func(hwnd uintptr, err error) { ready <- opened{hwnd, windows.GetCurrentThreadId(), err} })
	}()
	o := <-ready
	if o.hwnd == 0 {
		t.Fatalf("create text box: %v", o.err)
	}
	t.Cleanup(func() {
		_, _, _ = procPostThreadMessage.Call(uintptr(o.thread), wmQuit, 0, 0)
		<-closed
	})
	focus(t, o.hwnd)
	return o.hwnd
}

// runTextBox opens a text box and handles its messages until it's told to
// quit. The thread belongs to the window.
func runTextBox(onOpen func(hwnd uintptr, err error)) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	class, err := windows.UTF16PtrFromString("EDIT")
	if err != nil {
		onOpen(0, err)
		return
	}
	hwnd, _, err := procCreateWindowEx.Call(0, uintptr(unsafe.Pointer(class)), 0,
		wsOverlappedWindow|wsVisible|esMultiline, 100, 100, 400, 200, 0, 0, 0, 0)
	if hwnd != 0 {
		_, _, _ = procSetForegroundWindow.Call(hwnd)
		_, _, _ = procSetFocus.Call(hwnd)
	}
	onOpen(hwnd, err)
	if hwnd == 0 {
		return
	}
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
}

func focus(t testing.TB, hwnd uintptr) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for uintptr(windows.GetForegroundWindow()) != hwnd {
		if time.Now().After(deadline) {
			t.Skip("the text box can't get focus here")
		}
		// Windows only lets the process that got the last input take focus.
		_ = win32.SendKeys(win32.Press(win32.VKMask)...)
		_, _, _ = procSetForegroundWindow.Call(hwnd)
		time.Sleep(50 * time.Millisecond)
	}
}

// Text returns the text of a window, also of another process.
func Text(hwnd uintptr) string {
	var buf [4096]uint16
	_, _, _ = procSendMessage.Call(hwnd, wmGetText, uintptr(len(buf)), uintptr(unsafe.Pointer(&buf[0])))
	return windows.UTF16ToString(buf[:])
}

// SelectAll selects the text of a text box.
func SelectAll(hwnd uintptr) {
	_, _, _ = procSendMessage.Call(hwnd, emSetSel, 0, ^uintptr(0)) // returns nothing
}

const processVar = "VOOCL_TEST_TEXTBOX"

// StartTextBoxProcess opens a text box that belongs to another process, like
// another app. TestMain has to call RunTextBoxProcess if IsTextBoxProcess.
func StartTextBoxProcess(t testing.TB) uintptr {
	t.Helper()
	cmd := exec.CommandContext(t.Context(), os.Args[0]) //nolint:gosec // this test binary
	cmd.Env = append(os.Environ(), processVar+"=1")
	out, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = cmd.Process.Kill()
		_ = cmd.Wait() // reports that it was killed
	})
	line, err := bufio.NewReader(out).ReadString('\n')
	hwnd, parseErr := strconv.ParseUint(strings.TrimSpace(line), 10, 64)
	if err = errors.Join(err, parseErr); err != nil {
		t.Fatalf("start text box process: %v", err)
	}
	focus(t, uintptr(hwnd))
	return uintptr(hwnd)
}

// IsTextBoxProcess reports whether this process was started by
// StartTextBoxProcess.
func IsTextBoxProcess() bool { return os.Getenv(processVar) != "" }

// RunTextBoxProcess shows the text box until the process is killed.
func RunTextBoxProcess() {
	runTextBox(func(hwnd uintptr, _ error) { fmt.Println(hwnd) })
}
