#include <CoreGraphics/CoreGraphics.h>

// tapEvent is in listener_darwin.go.
extern CGEventRef tapEvent(CGEventTapProxy proxy, CGEventType type, CGEventRef event, void *info);

CFMachPortRef createTap(uintptr_t handle) {
	CGEventMask mask = CGEventMaskBit(kCGEventKeyDown) | CGEventMaskBit(kCGEventKeyUp) |
		CGEventMaskBit(kCGEventFlagsChanged) | CGEventMaskBit(kCGEventOtherMouseDown) |
		CGEventMaskBit(kCGEventOtherMouseUp);
	return CGEventTapCreate(kCGSessionEventTap, kCGHeadInsertEventTap, kCGEventTapOptionDefault, mask,
		tapEvent, (void *)handle);
}

CFRunLoopSourceRef addTap(CFMachPortRef tap) {
	CFRunLoopSourceRef source = CFMachPortCreateRunLoopSource(NULL, tap, 0);
	if (source) {
		CFRunLoopAddSource(CFRunLoopGetCurrent(), source, kCFRunLoopCommonModes);
		CGEventTapEnable(tap, true);
	}
	return source;
}

void removeTap(CFMachPortRef tap, CFRunLoopSourceRef source) {
	CGEventTapEnable(tap, false);
	if (source) {
		CFRunLoopRemoveSource(CFRunLoopGetCurrent(), source, kCFRunLoopCommonModes);
		CFRelease(source);
	}
	CFMachPortInvalidate(tap);
	CFRelease(tap);
}

// stopLoop stops a run loop, also one that isn't running at the moment: then
// it stops as soon as it runs again.
void stopLoop(CFRunLoopRef loop) {
	CFRunLoopPerformBlock(loop, kCFRunLoopDefaultMode, ^{
		CFRunLoopStop(CFRunLoopGetCurrent());
	});
	CFRunLoopWakeUp(loop);
}

void runFor(double seconds) {
	CFRunLoopRunInMode(kCFRunLoopDefaultMode, seconds, false);
}
