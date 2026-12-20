package paste

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/win32"
)

// winSystem implements system with Win32 calls.
type winSystem struct {
	formats   privateFormats
	integrity uint32 // our own integrity level
}

func newSystem(context.Context, *slog.Logger) (system, error) {
	formats, err := registerPrivateFormats()
	if err != nil {
		return nil, err
	}
	level, err := integrityLevel(windows.GetCurrentProcessToken())
	if err != nil {
		return nil, fmt.Errorf("read own integrity level: %w", err)
	}
	return &winSystem{formats: formats, integrity: level}, nil
}

// canPaste checks the foreground window (GetForegroundWindow). Windows drops
// input sent to windows of a process with a higher integrity level, such as
// apps running as Administrator, without reporting an error.
func (s *winSystem) canPaste() (ok bool, reason string) {
	hwnd := windows.GetForegroundWindow()
	if hwnd == 0 {
		return false, "no focused window"
	}
	if win32.IsShell(hwnd) {
		return false, "desktop or taskbar is focused"
	}
	pid, err := win32.ProcessID(hwnd)
	if err != nil {
		return false, "focused window is gone"
	}
	level, err := processIntegrity(pid)
	switch {
	case errors.Is(err, windows.ERROR_ACCESS_DENIED):
		return false, "focused app is protected"
	case err != nil:
		// Unknown is better tried than refused: the text is in history either way.
		return true, ""
	case level > s.integrity:
		return false, "focused app runs as Administrator"
	}
	return true, ""
}

// processIntegrity returns the integrity level of a process.
func processIntegrity(pid uint32) (uint32, error) {
	p, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return 0, fmt.Errorf("open process: %w", err)
	}
	defer closeHandle(p)
	var token windows.Token
	if err := windows.OpenProcessToken(p, windows.TOKEN_QUERY, &token); err != nil {
		return 0, fmt.Errorf("open process token: %w", err)
	}
	defer closeHandle(windows.Handle(token))
	return integrityLevel(token)
}

// closeHandle closes a handle this package opened. That can only fail for an
// invalid handle, which would be a bug here, not something to report.
func closeHandle(h windows.Handle) { _ = windows.CloseHandle(h) }

// sid is the memory layout of a Windows SID of the largest size. The accessors
// in x/sys fail Go's pointer checks for a SID that lies in Go memory.
type sid struct {
	revision, count uint8
	authority       [6]uint8
	subAuthority    [15]uint32
}

// integrityLevel reads a token's integrity level (TokenIntegrityLevel): the
// last part of its label's SID.
func integrityLevel(token windows.Token) (uint32, error) {
	// Windows stores the SID behind the label, and its address in the label.
	var info struct {
		label windows.Tokenmandatorylabel
		_     sid
	}
	var n uint32
	err := windows.GetTokenInformation(token, windows.TokenIntegrityLevel, (*byte)(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info)), &n)
	if err != nil {
		return 0, fmt.Errorf("read integrity level: %w", err)
	}
	id := (*sid)(unsafe.Pointer(info.label.Label.Sid))
	if id == nil || id.count == 0 || int(id.count) > len(id.subAuthority) {
		return 0, errors.New("read integrity level: unexpected SID")
	}
	return id.subAuthority[id.count-1], nil
}

// close does nothing: Windows keeps what's on the clipboard.
func (s *winSystem) close(context.Context) {}

var modifierKeys = []uint16{
	win32.VKLCtrl, win32.VKRCtrl, win32.VKLAlt, win32.VKRAlt,
	win32.VKLShift, win32.VKRShift, win32.VKLWin, win32.VKRWin,
}

func (s *winSystem) modifiersHeld() bool {
	return slices.ContainsFunc(modifierKeys, win32.IsKeyDown)
}

func (s *winSystem) releaseModifiers() error {
	// Without the mask key, releasing Alt or Win would open a menu.
	events := win32.Press(win32.VKMask)
	for _, vk := range modifierKeys {
		if win32.IsKeyDown(vk) {
			events = append(events, win32.KeyEvent{VK: vk, Up: true})
		}
	}
	return win32.SendKeys(events...)
}

func (s *winSystem) sendPaste() error {
	return win32.SendKeys(
		win32.KeyEvent{VK: win32.VKLCtrl},
		win32.KeyEvent{VK: win32.VKV},
		win32.KeyEvent{VK: win32.VKV, Up: true},
		win32.KeyEvent{VK: win32.VKLCtrl, Up: true},
	)
}

func (s *winSystem) sendEnter() error { return win32.SendKeys(win32.Press(win32.VKReturn)...) }

// sendCopy presses Ctrl+Insert. Unlike Ctrl+C, it doesn't stop programs in a
// terminal when nothing is selected.
func (s *winSystem) sendCopy() error {
	return win32.SendKeys(
		win32.KeyEvent{VK: win32.VKLCtrl},
		win32.KeyEvent{VK: win32.VKInsert},
		win32.KeyEvent{VK: win32.VKInsert, Up: true},
		win32.KeyEvent{VK: win32.VKLCtrl, Up: true},
	)
}
