package macos

/*
#cgo LDFLAGS: -framework ApplicationServices -framework CoreFoundation
#include <ApplicationServices/ApplicationServices.h>

static bool askTrust(void) {
	const void *keys[] = {kAXTrustedCheckOptionPrompt};
	const void *values[] = {kCFBooleanTrue};
	CFDictionaryRef options = CFDictionaryCreate(NULL, keys, values, 1,
		&kCFCopyStringDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
	bool trusted = AXIsProcessTrustedWithOptions(options);
	CFRelease(options);
	return trusted;
}
*/
import "C"

import (
	"context"
	"fmt"
	"os/exec"
)

// accessibilitySettings is the page of System Settings where the user allows
// Accessibility.
const accessibilitySettings = "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"

// Trusted reports whether the user lets Voocl use Accessibility. It counts as
// soon as they switch it on.
func Trusted() bool { return C.AXIsProcessTrusted() != 0 }

// AskTrust shows macOS's question about Accessibility if Voocl isn't trusted,
// and returns whether it is. The question points to System Settings.
func AskTrust() bool { return bool(C.askTrust()) }

// OpenAccessibilitySettings opens the page of System Settings where the user
// switches Accessibility on for Voocl.
func OpenAccessibilitySettings(ctx context.Context) error {
	if err := exec.CommandContext(ctx, "open", accessibilitySettings).Run(); err != nil {
		return fmt.Errorf("open Accessibility settings: %w", err)
	}
	return nil
}
