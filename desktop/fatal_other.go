//go:build !windows

package desktop

// ShowFatal does nothing: main prints the error to the terminal.
func ShowFatal(error) {}
