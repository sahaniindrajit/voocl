#import <AppKit/AppKit.h>
#include <stdlib.h>
#include <string.h>
#include "apps_darwin.h"

static char *copyString(NSString *s) {
	return s ? strdup([s UTF8String]) : NULL;
}

static App appOf(NSRunningApplication *app) {
	App a = {0};
	a.pid = app.processIdentifier;
	a.bundleID = copyString(app.bundleIdentifier);
	a.name = copyString(app.localizedName);
	a.path = copyString(app.bundleURL.path);
	return a;
}

App *frontmostApp(void) {
	@autoreleasepool {
		NSRunningApplication *app = [[NSWorkspace sharedWorkspace] frontmostApplication];
		App *a = app ? malloc(sizeof(App)) : NULL;
		if (a) {
			*a = appOf(app);
		}
		return a;
	}
}

App *windowApps(int max, int *count) {
	@autoreleasepool {
		*count = 0;
		CFArrayRef windows = CGWindowListCopyWindowInfo(
			kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID);
		App *out = windows ? calloc(max, sizeof(App)) : NULL;
		if (!out) {
			if (windows) {
				CFRelease(windows);
			}
			return NULL;
		}
		NSMutableArray<NSNumber *> *seen = [NSMutableArray array];
		int n = 0;
		for (NSDictionary *w in (__bridge NSArray *)windows) {
			if ([w[(id)kCGWindowLayer] intValue] != 0 || n >= max) {
				continue; // menus, the Dock and panels have other layers
			}
			NSNumber *pid = w[(id)kCGWindowOwnerPID];
			if ([seen containsObject:pid]) {
				continue;
			}
			[seen addObject:pid];
			NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid.intValue];
			if (app && app.activationPolicy == NSApplicationActivationPolicyRegular) {
				out[n++] = appOf(app);
			}
		}
		CFRelease(windows);
		*count = n;
		return out;
	}
}

void *appIcon(const char *path, int size, int *length) {
	@autoreleasepool {
		*length = 0;
		NSString *file = [NSString stringWithUTF8String:path];
		if (!file || ![[NSFileManager defaultManager] fileExistsAtPath:file]) {
			return NULL; // it would be the icon of any document
		}
		NSRect rect = NSMakeRect(0, 0, size, size);
		CGImageRef image = [[[NSWorkspace sharedWorkspace] iconForFile:file] CGImageForProposedRect:&rect context:nil hints:nil];
		if (!image) {
			return NULL;
		}
		NSBitmapImageRep *bitmap = [[[NSBitmapImageRep alloc] initWithCGImage:image] autorelease];
		NSData *png = [bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
		void *out = png.length ? malloc(png.length) : NULL;
		if (out) {
			memcpy(out, png.bytes, png.length);
			*length = (int)png.length;
		}
		return out;
	}
}

bool activateApp(int pid) {
	@autoreleasepool {
		NSRunningApplication *app = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
		return app && [app activateWithOptions:0];
	}
}

void freeApps(App *a, int n) {
	for (int i = 0; i < n; i++) {
		free(a[i].bundleID);
		free(a[i].name);
		free(a[i].path);
	}
	free(a);
}
