//go:build !windows

package sound

// play does nothing yet on other systems (ROADMAP.md, M6).
func play([]byte) {}
