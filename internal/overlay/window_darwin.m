#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#include "window_darwin.h"

// barButton and barGone are in window_darwin.go.
extern void barButton(uintptr_t handle, bool down);
extern void barGone(uintptr_t handle);

// onMain runs block on the main thread, where AppKit wants its windows
// handled, and waits for it, but at most the given seconds: the main thread
// may be waiting for the bar itself, such as when the app quits. It reports
// whether block ran in time.
static bool onMain(double seconds, dispatch_block_t block) {
	if ([NSThread isMainThread]) {
		block();
		return true;
	}
	dispatch_semaphore_t done = dispatch_semaphore_create(0);
	dispatch_async(dispatch_get_main_queue(), ^{
		block();
		dispatch_semaphore_signal(done);
	});
	bool ok = dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(seconds * NSEC_PER_SEC))) == 0;
	dispatch_release(done);
	return ok;
}

// later runs block on the main thread without waiting.
static void later(dispatch_block_t block) {
	dispatch_async(dispatch_get_main_queue(), block);
}

@interface VooclBarView : NSView
@property uintptr_t handle;
@end

@implementation VooclBarView
- (BOOL)acceptsFirstMouse:(NSEvent *)event {
	return YES;
}
- (void)mouseDown:(NSEvent *)event {
	barButton(self.handle, true);
}
- (void)mouseUp:(NSEvent *)event {
	barButton(self.handle, false);
}
@end

void *barCreate(uintptr_t handle, double seconds) {
	__block NSPanel *panel = nil;
	bool ok = onMain(seconds, ^{
		panel = [[NSPanel alloc] initWithContentRect:NSMakeRect(0, 0, 1, 1)
		                                   styleMask:NSWindowStyleMaskBorderless | NSWindowStyleMaskNonactivatingPanel
		                                     backing:NSBackingStoreBuffered
		                                       defer:YES];
		panel.title = @"Voocl floating bar";
		panel.level = NSStatusWindowLevel;
		panel.opaque = NO;
		panel.backgroundColor = [NSColor clearColor];
		panel.hasShadow = NO; // the picture has its own
		panel.hidesOnDeactivate = NO;
		panel.floatingPanel = YES;
		panel.becomesKeyOnlyIfNeeded = YES;
		panel.ignoresMouseEvents = YES;
		panel.releasedWhenClosed = NO;
		panel.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces |
			NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorStationary |
			NSWindowCollectionBehaviorIgnoresCycle;
		VooclBarView *view = [[[VooclBarView alloc] initWithFrame:NSMakeRect(0, 0, 1, 1)] autorelease];
		view.handle = handle;
		view.wantsLayer = YES;
		view.layer.contentsGravity = kCAGravityResize;
		panel.contentView = view;
	});
	return ok ? panel : NULL; // made too late, the panel stays hidden and unused
}

// barDestroy removes the panel later, without waiting: the main thread may be
// waiting for the bar to stop, when the app quits. Clicks carry the handle
// until the panel is gone, so only then may Go free it.
void barDestroy(void *p, uintptr_t handle) {
	later(^{
		NSPanel *panel = (NSPanel *)p;
		((VooclBarView *)panel.contentView).handle = 0; // no more clicks to Go
		[panel orderOut:nil];
		[panel release];
		barGone(handle);
	});
}

Screen barScreen(double seconds) {
	__block Screen s = {0, 0, 0, 0, 1};
	onMain(seconds, ^{
		NSScreen *screen = [NSScreen mainScreen];
		if (!screen) {
			screen = [[NSScreen screens] firstObject];
		}
		if (screen) {
			NSRect r = screen.visibleFrame;
			s = (Screen){r.origin.x, r.origin.y, r.size.width, r.size.height, screen.backingScaleFactor};
		}
	});
	return s;
}

void barShow(void *p, const void *pixels, int width, int height, double x, double y, double scale) {
	// Copied now: the pixels belong to Go.
	CFDataRef data = CFDataCreate(NULL, pixels, (CFIndex)width * height * 4);
	CGDataProviderRef provider = CGDataProviderCreateWithCFData(data);
	CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
	CGImageRef image = CGImageCreate(width, height, 8, 32, width * 4, space,
		kCGImageAlphaPremultipliedLast | kCGBitmapByteOrder32Big, provider, NULL, false, kCGRenderingIntentDefault);
	CGColorSpaceRelease(space);
	CGDataProviderRelease(provider);
	CFRelease(data);
	if (!image) {
		return;
	}
	later(^{
		NSPanel *panel = (NSPanel *)p;
		[CATransaction begin];
		[CATransaction setDisableActions:YES]; // no fading between frames
		[panel setFrame:NSMakeRect(x, y, width / scale, height / scale) display:NO];
		panel.contentView.layer.contentsScale = scale;
		panel.contentView.layer.contents = (id)image;
		[CATransaction commit];
		if (!panel.visible) {
			[panel orderFrontRegardless];
		}
		CGImageRelease(image);
	});
}

void barHide(void *p) {
	later(^{
		[(NSPanel *)p orderOut:nil];
	});
}

void barClickable(void *p, bool clickable) {
	later(^{
		NSPanel *panel = (NSPanel *)p;
		panel.ignoresMouseEvents = !clickable;
		if (clickable) {
			// Hands the change to the window server at once. Otherwise a click
			// right after can still go to the window below.
			[panel orderFrontRegardless];
		}
	});
}

void *barFind(void) {
	__block NSWindow *found = nil;
	onMain(1, ^{
		for (NSWindow *w in [NSApp windows]) {
			// A bar that has stopped no longer passes clicks on.
			if ([w.title isEqualToString:@"Voocl floating bar"] && ((VooclBarView *)w.contentView).handle != 0) {
				found = w;
			}
		}
	});
	return found;
}

BarState barState(void *p) {
	__block BarState s = {0};
	onMain(1, ^{
		NSPanel *panel = (NSPanel *)p;
		NSRect r = panel.frame;
		NSScreen *main = [[NSScreen screens] firstObject];
		s = (BarState){r.origin.x, r.origin.y, r.size.width, r.size.height,
			panel.visible, panel.keyWindow, panel.ignoresMouseEvents, [NSApp isActive],
			main ? main.frame.size.height : 0};
	});
	return s;
}

void barBusyMain(double seconds) {
	later(^{
		[NSThread sleepForTimeInterval:seconds];
	});
}

void runAppKit(void) {
	[NSApplication sharedApplication];
	[NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
	[NSApp run];
}

void barPointer(double *x, double *y) {
	NSPoint at = [NSEvent mouseLocation];
	*x = at.x;
	*y = at.y;
}
