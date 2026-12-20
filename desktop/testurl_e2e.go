//go:build e2e

package desktop

import (
	"os"
	"strings"
)

// testURL lets the end-to-end tests replace a provider with a local server.
func testURL(name string) string { return os.Getenv(name) }

// testBrowserArgs lets the end-to-end tests control the page in the window.
func testBrowserArgs() []string { return strings.Fields(os.Getenv("VOOCL_BROWSER_ARGS")) }
