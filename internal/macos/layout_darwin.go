package macos

/*
#cgo LDFLAGS: -framework Carbon -framework CoreFoundation
#include <Carbon/Carbon.h>
#include <dispatch/dispatch.h>
#include <pthread.h>

// lookUp returns the key code whose key types ch while Command is held, in the
// layout macOS uses for shortcuts, or -1 if there's none.
static int lookUp(UniChar ch) {
	TISInputSourceRef source = TISCopyCurrentASCIICapableKeyboardLayoutInputSource();
	if (!source) {
		return -1;
	}
	int found = -1;
	CFDataRef data = TISGetInputSourceProperty(source, kTISPropertyUnicodeKeyLayoutData);
	if (data) {
		const UCKeyboardLayout *layout = (const UCKeyboardLayout *)CFDataGetBytePtr(data);
		UInt32 command = (cmdKey >> 8) & 0xFF;
		for (UInt16 code = 0; code < 128 && found < 0; code++) {
			UInt32 dead = 0;
			UniChar out[4];
			UniCharCount length = 0;
			OSStatus err = UCKeyTranslate(layout, code, kUCKeyActionDown, command, LMGetKbdType(),
				kUCKeyTranslateNoDeadKeysBit, &dead, 4, &length, out);
			if (err == noErr && length == 1 && out[0] == ch) {
				found = code;
			}
		}
	}
	CFRelease(source);
	return found;
}

// keyFor runs lookUp on the main thread, where macOS wants it, waiting at most
// the given seconds. It returns -1 if that took too long.
static int keyFor(UniChar ch, double seconds) {
	if (pthread_main_np()) {
		return lookUp(ch);
	}
	__block int found = -1;
	dispatch_semaphore_t done = dispatch_semaphore_create(0);
	dispatch_retain(done); // for the block, which may run after the wait
	dispatch_async(dispatch_get_main_queue(), ^{
		found = lookUp(ch);
		dispatch_semaphore_signal(done);
		dispatch_release(done);
	});
	bool ok = dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(seconds * NSEC_PER_SEC))) == 0;
	dispatch_release(done);
	return ok ? found : -1;
}

static void runMainLoop(void) {
	CFRunLoopRun();
}
*/
import "C"

import "time"

// layoutWait is how long KeyFor waits for the main thread.
const layoutWait = 200 * time.Millisecond

// KeyFor returns the key code of the key that types r with Command held, in
// the keyboard layout macOS uses for shortcuts. Shortcuts follow the layout:
// on Dvorak, Command+V is where the period is on a US keyboard. It returns
// fallback if no key types r, or if the main thread didn't answer in time:
// the key found last time is a good one.
func KeyFor(r rune, fallback uint16) uint16 {
	if r > 0xFFFF {
		return fallback
	}
	if code := C.keyFor(C.UniChar(r), C.double(layoutWait.Seconds())); code >= 0 {
		return uint16(code)
	}
	return fallback
}

// runMainLoop runs the main thread's loop until the process ends. The app has
// AppKit's; tests that need the main thread run this.
func runMainLoop() { C.runMainLoop() }
