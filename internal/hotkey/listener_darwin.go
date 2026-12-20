package hotkey

/*
#cgo LDFLAGS: -framework CoreGraphics -framework CoreFoundation
#include <CoreGraphics/CoreGraphics.h>

CFMachPortRef createTap(uintptr_t handle);
CFRunLoopSourceRef addTap(CFMachPortRef tap);
void removeTap(CFMachPortRef tap, CFRunLoopSourceRef source);
void runFor(double seconds);
void stopLoop(CFRunLoopRef loop);
*/
import "C"

import (
	"context"
	"errors"
	"runtime"
	"runtime/cgo"
	"time"
	"unsafe"

	"github.com/sahaniindrajit/voocl/internal/macos"
)

const (
	// heldCheck is how often held keys are verified while push-to-talk is
	// active, in case their release was missed.
	heldCheck = 250 * time.Millisecond
	// pressSettle is how long after a press the check leaves the key alone:
	// macOS's record of held keys can be a moment behind the tap.
	pressSettle = 200 * time.Millisecond
	// idleWait is how long the tap's thread sleeps otherwise, at most. It
	// wakes up for every key anyway.
	idleWait = 2 * time.Second
	// trustCheck is how often Run looks whether the user has allowed
	// Accessibility.
	trustCheck = time.Second
)

// Mouse buttons by their number in macOS.
var buttons = map[int64]Key{2: MouseMiddle, 3: Mouse4, 4: Mouse5}

// Run watches the keyboard with an event tap until ctx is done. macOS only
// allows that with Accessibility, so Run waits until the user has switched it
// on. Events arrive on the run loop of Run's thread.
func (l *Listener) Run(ctx context.Context) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if !waitForTrust(ctx, l) {
		return nil
	}

	t := &tap{Listener: l, loop: C.CFRunLoopGetCurrent(), pressed: map[Key]time.Time{}}
	handle := cgo.NewHandle(t)
	defer handle.Delete()
	t.port = C.createTap(C.uintptr_t(handle))
	if t.port == 0 { // cgo makes CoreFoundation references numbers
		return errors.New("watch the keyboard: macOS refused the event tap")
	}
	source := C.addTap(t.port)
	defer C.removeTap(t.port, source)
	if source == 0 {
		return errors.New("watch the keyboard: no run loop source")
	}
	stop := context.AfterFunc(ctx, func() { C.stopLoop(t.loop) })
	defer stop()
	l.log.Info("watching the keyboard")

	for ctx.Err() == nil {
		wait := idleWait
		if t.talking() {
			wait = heldCheck
		}
		C.runFor(C.double(wait.Seconds()))
		if t.talking() {
			t.checkHeldKeys(0)
		}
	}
	return nil
}

// waitForTrust returns true when the user has allowed Accessibility, or false
// when ctx is done.
func waitForTrust(ctx context.Context, l *Listener) bool {
	if macos.Trusted() {
		return true
	}
	l.log.Info("waiting for Accessibility")
	ticker := time.NewTicker(trustCheck)
	defer ticker.Stop()
	for !macos.Trusted() {
		select {
		case <-ctx.Done():
			return false
		case <-ticker.C:
		}
	}
	return true
}

// tap is the state of a running Listener. Its methods run on Run's thread.
type tap struct {
	*Listener
	port    C.CFMachPortRef
	loop    C.CFRunLoopRef
	pressed map[Key]time.Time // when held keys went down; guarded by mu
}

//export tapEvent
func tapEvent(_ C.CGEventTapProxy, kind C.CGEventType, event C.CGEventRef, info unsafe.Pointer) C.CGEventRef {
	t, ok := cgo.Handle(uintptr(info)).Value().(*tap)
	if ok && t.handleEvent(kind, event) {
		return 0 // a null event, which hides it from apps
	}
	return event
}

// handleEvent handles one event and reports whether to hide it from apps.
func (t *tap) handleEvent(kind C.CGEventType, event C.CGEventRef) bool {
	switch kind {
	case C.kCGEventTapDisabledByTimeout, C.kCGEventTapDisabledByUserInput:
		C.CGEventTapEnable(t.port, true) // macOS turns slow taps off
		return false
	}
	if int64(C.CGEventGetIntegerValueField(event, C.kCGEventSourceUserData)) == macos.InputTag {
		return false
	}
	code := uint16(C.CGEventGetIntegerValueField(event, C.kCGKeyboardEventKeycode))
	var key Key
	var down bool
	switch kind {
	case C.kCGEventKeyDown, C.kCGEventKeyUp:
		key, down = keyCodes[code], kind == C.kCGEventKeyDown
		if down && key != 0 && C.CGEventGetIntegerValueField(event, C.kCGKeyboardEventAutorepeat) != 0 {
			return t.onRepeat(key)
		}
	case C.kCGEventFlagsChanged:
		key = keyOf(code)
		down = modifierDown(code, uint64(C.CGEventGetFlags(event)))
	case C.kCGEventOtherMouseDown, C.kCGEventOtherMouseUp:
		key = buttons[int64(C.CGEventGetIntegerValueField(event, C.kCGMouseEventButtonNumber))]
		down = kind == C.kCGEventOtherMouseDown
	}
	if key == 0 {
		return false
	}
	return t.onButton(key, down)
}

// onButton handles a press or release of a key or mouse button and reports
// whether to hide it from apps.
func (t *tap) onButton(key Key, down bool) bool {
	if down {
		t.checkHeldKeys(key)
	}
	wasTalking := t.talking()
	now := time.Now()
	t.mu.Lock()
	if down {
		t.pressed[key] = now
	} else {
		delete(t.pressed, key)
	}
	r := t.matcher.handle(key, down, now)
	t.mu.Unlock()
	t.report(r)
	if !wasTalking && t.talking() {
		C.CFRunLoopStop(t.loop) // so Run starts checking held keys
	}
	return r.swallow
}

// onRepeat handles a key-down that macOS repeats while the key is held, and
// reports whether to hide it from apps.
func (t *tap) onRepeat(key Key) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.matcher.handleRepeat(key, time.Now()).swallow
}

// checkHeldKeys releases keys the matcher thinks are held but the keyboard
// says aren't. That happens when the release went to the lock screen or a
// secure text field. except is the key currently being handled.
func (t *tap) checkHeldKeys(except Key) {
	held := macos.ModifierFlags()
	now := time.Now()
	t.mu.Lock()
	var stale []Key
	if t.matcher.capture == nil {
		for _, k := range t.matcher.heldKeys() {
			code, ok := codeOf(k)
			if ok && k != except && now.Sub(t.pressed[k]) >= pressSettle && !modifierDown(code, held) {
				stale = append(stale, k)
				delete(t.pressed, k)
			}
		}
	}
	r := t.matcher.forget(stale, now)
	t.mu.Unlock()
	t.report(r)
}

// report passes on the matcher's events. macOS needs no mask key: Option and
// Control do nothing on their own.
func (t *tap) report(r result) {
	for _, ev := range r.events {
		t.onEvent(ev)
	}
}

func (t *tap) talking() bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.matcher.talking
}
