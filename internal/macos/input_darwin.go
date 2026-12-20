package macos

/*
#cgo LDFLAGS: -framework CoreGraphics -framework CoreFoundation
#include <CoreGraphics/CoreGraphics.h>

static bool post(CGKeyCode code, bool down, bool repeat, bool modifier, CGEventFlags flags, int64_t tag) {
	CGEventSourceRef source = CGEventSourceCreate(kCGEventSourceStatePrivate);
	CGEventRef e = CGEventCreateKeyboardEvent(source, code, down);
	if (source) {
		CFRelease(source);
	}
	if (!e) {
		return false;
	}
	if (modifier) {
		CGEventSetType(e, kCGEventFlagsChanged);
	}
	CGEventSetFlags(e, flags);
	CGEventSetIntegerValueField(e, kCGKeyboardEventAutorepeat, repeat);
	CGEventSetIntegerValueField(e, kCGEventSourceUserData, tag);
	CGEventPost(kCGHIDEventTap, e);
	CFRelease(e);
	return true;
}

static void postMouse(CGEventType type, double x, double y) {
	CGEventSourceRef source = CGEventSourceCreate(kCGEventSourceStatePrivate);
	CGEventRef e = CGEventCreateMouseEvent(source, type, CGPointMake(x, y), kCGMouseButtonLeft);
	if (source) {
		CFRelease(source);
	}
	if (e) {
		if (type != kCGEventMouseMoved) {
			CGEventSetIntegerValueField(e, kCGMouseEventClickState, 1);
		}
		CGEventPost(kCGHIDEventTap, e);
		CFRelease(e);
	}
}

static CGEventFlags flagsState(void) {
	return CGEventSourceFlagsState(kCGEventSourceStateCombinedSessionState);
}
*/
import "C"

import "errors"

// InputTag marks key events sent by Voocl, so its own shortcuts ignore them.
const InputTag = 0x566F6F63

// Flags are the modifier keys held during a key event.
type Flags uint64

// Modifier flags.
const (
	FlagShift   Flags = C.kCGEventFlagMaskShift
	FlagControl Flags = C.kCGEventFlagMaskControl
	FlagOption  Flags = C.kCGEventFlagMaskAlternate
	FlagCommand Flags = C.kCGEventFlagMaskCommand
)

// Virtual key codes of the keys Voocl presses, and of the modifiers. They name
// places on the keyboard, as on a US one.
const (
	KeyC            uint16 = 0x08
	KeyV            uint16 = 0x09
	KeyReturn       uint16 = 0x24
	KeySpace        uint16 = 0x31
	KeyEscape       uint16 = 0x35
	KeyRightCommand uint16 = 0x36
	KeyCommand      uint16 = 0x37
	KeyShift        uint16 = 0x38
	KeyOption       uint16 = 0x3A
	KeyControl      uint16 = 0x3B
	KeyRightShift   uint16 = 0x3C
	KeyRightOption  uint16 = 0x3D
	KeyRightControl uint16 = 0x3E
)

// KeyEvent is a press or release of a key.
type KeyEvent struct {
	Code  uint16
	Up    bool
	Flags Flags
	// Repeat marks a press that the keyboard repeats while the key is held.
	Repeat bool
}

// IsModifier reports whether code is a modifier key, whose events macOS
// reports as a change of the flags.
func IsModifier(code uint16) bool { return code >= KeyRightCommand && code <= KeyRightControl }

// SendKeys presses keys in the focused app, tagged with InputTag. It needs
// Accessibility.
func SendKeys(events ...KeyEvent) error { return post(InputTag, events) }

// SimulateUserKeys presses keys as if the user did. Only for tests.
func SimulateUserKeys(events ...KeyEvent) error { return post(0, events) }

// SimulatePointer moves the pointer to x, y, in points from the top left of
// the main screen, as if the user moved it. It's for tests.
func SimulatePointer(x, y float64) { C.postMouse(C.kCGEventMouseMoved, C.double(x), C.double(y)) }

// SimulateClick clicks the left mouse button at x, y, like SimulatePointer.
func SimulateClick(x, y float64) {
	C.postMouse(C.kCGEventLeftMouseDown, C.double(x), C.double(y))
	C.postMouse(C.kCGEventLeftMouseUp, C.double(x), C.double(y))
}

func post(tag int64, events []KeyEvent) error {
	for _, e := range events {
		if !C.post(C.CGKeyCode(e.Code), C.bool(!e.Up), C.bool(e.Repeat), C.bool(IsModifier(e.Code)), C.CGEventFlags(e.Flags), C.int64_t(tag)) {
			return errors.New("press keys: macOS couldn't create the event")
		}
	}
	return nil
}

// ModifierFlags returns the flags of the modifiers that are down: held by the
// user, or pressed by an app and not released yet. Besides the flags above,
// macOS sets one bit per key where it knows the side.
func ModifierFlags() uint64 { return uint64(C.flagsState()) }

// ModifiersHeld reports whether Shift, Control, Option or Command is down.
func ModifiersHeld() bool {
	return Flags(ModifierFlags())&(FlagShift|FlagControl|FlagOption|FlagCommand) != 0
}
