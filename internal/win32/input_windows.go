package win32

import (
	"errors"
	"fmt"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Virtual-key codes used for synthetic input.
const (
	VKControl = 0x11
	VKMenu    = 0x12
	VKReturn  = 0x0D
	VKInsert  = 0x2D
	VKC       = 0x43
	VKV       = 0x56
	VKLShift  = 0xA0
	VKRShift  = 0xA1
	VKLCtrl   = 0xA2
	VKRCtrl   = 0xA3
	VKLAlt    = 0xA4
	VKRAlt    = 0xA5
	VKLWin    = 0x5B
	VKRWin    = 0x5C
	// VKMask is an unassigned key. Sending it while Alt or Win is held stops
	// Windows from opening a menu when the modifier is released.
	VKMask = 0xE8
)

// InputTag marks key events sent by Voocl, so its own hook ignores them.
const InputTag uintptr = 0x566F6F63

// ErrInputBlocked is returned when Windows refuses synthetic input, for
// example because the focused app runs as Administrator.
var ErrInputBlocked = errors.New("synthetic input blocked")

const (
	inputKeyboard    = 1
	keyeventfExtKey  = 0x0001
	keyeventfKeyUp   = 0x0002
	mapvkVKToVSC     = 0
	asyncKeyDownMask = 0x8000
)

var (
	user32               = windows.NewLazySystemDLL("user32.dll")
	procSendInput        = user32.NewProc("SendInput")
	procGetAsyncKeyState = user32.NewProc("GetAsyncKeyState")
	procMapVirtualKey    = user32.NewProc("MapVirtualKeyW")
)

// KeyEvent is one synthetic key press or release.
type KeyEvent struct {
	VK uint16
	Up bool
}

// Press returns the press and release of vk.
func Press(vk uint16) []KeyEvent {
	return []KeyEvent{{VK: vk}, {VK: vk, Up: true}}
}

// keyboardInput mirrors INPUT with a KEYBDINPUT inside. The padding makes it
// the size of the union's largest member (MOUSEINPUT) on 64-bit Windows.
type keyboardInput struct {
	typ       uint32
	_         uint32
	vk        uint16
	scan      uint16
	flags     uint32
	time      uint32
	_         uint32
	extraInfo uintptr
	_         [8]byte
}

// SendKeys sends key events to the focused window, tagged with InputTag so
// Voocl's own hook ignores them.
func SendKeys(events ...KeyEvent) error {
	return sendInput(InputTag, events)
}

// SimulateUserKeys sends key events that look like the user typed them. Tests
// use it to press shortcuts.
func SimulateUserKeys(events ...KeyEvent) error {
	return sendInput(0, events)
}

// sendInput wraps SendInput.
func sendInput(tag uintptr, events []KeyEvent) error {
	if len(events) == 0 {
		return nil
	}
	inputs := make([]keyboardInput, len(events))
	for i, e := range events {
		var flags uint32
		if e.Up {
			flags |= keyeventfKeyUp
		}
		if e.VK == VKRCtrl || e.VK == VKRAlt || e.VK == VKLWin || e.VK == VKRWin || e.VK == VKInsert {
			flags |= keyeventfExtKey
		}
		scan, _, _ := procMapVirtualKey.Call(uintptr(e.VK), mapvkVKToVSC)
		inputs[i] = keyboardInput{
			typ:       inputKeyboard,
			vk:        e.VK,
			scan:      uint16(scan),
			flags:     flags,
			extraInfo: tag,
		}
	}
	n, _, err := procSendInput.Call(uintptr(len(inputs)), uintptr(unsafe.Pointer(&inputs[0])), unsafe.Sizeof(inputs[0]))
	if int(n) != len(inputs) {
		return fmt.Errorf("%w: %w", ErrInputBlocked, err)
	}
	return nil
}

// IsKeyDown reports whether vk is currently held (GetAsyncKeyState).
func IsKeyDown(vk uint16) bool {
	r, _, _ := procGetAsyncKeyState.Call(uintptr(vk))
	return r&asyncKeyDownMask != 0
}
