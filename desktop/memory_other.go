//go:build !windows && !linux

package desktop

import "runtime/debug"

// freeMemory gives unused memory back to the system.
func freeMemory() error {
	debug.FreeOSMemory()
	return nil
}
