//go:build e2e

package desktop

import (
	"os"
	"strings"
	"time"
)

// testURL lets the end-to-end tests replace a provider with a local server.
func testURL(name string) string { return os.Getenv(name) }

// testBrowserArgs lets the end-to-end tests control the page in the window.
func testBrowserArgs() []string { return strings.Fields(os.Getenv("VOOCL_BROWSER_ARGS")) }

// testDelay shortens a waiting time for the end-to-end tests.
func testDelay(name string) time.Duration {
	d, err := time.ParseDuration(os.Getenv(name))
	if err != nil {
		return 0 // not set: the normal time
	}
	return d
}
