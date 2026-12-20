//go:build !e2e

package desktop

// testURL is always empty in real builds: API keys only ever go to the
// providers.
func testURL(string) string { return "" }

func testBrowserArgs() []string { return nil }
