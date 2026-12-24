//go:build !e2e

package desktop

import "time"

// testURL is always empty in real builds: API keys only ever go to the
// providers.
func testURL(string) string { return "" }

func testBrowserArgs() []string { return nil }

func testPage() string { return "" }

func testDelay(string) time.Duration { return 0 }
