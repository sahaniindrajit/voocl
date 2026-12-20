//go:build !windows

package parakeet

import "os/exec"

// hideWindow does nothing: only Windows opens consoles for processes.
func hideWindow(*exec.Cmd) {}
