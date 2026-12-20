// Package x11 connects to the X server on Linux: raw key presses, key grabs,
// simulated keys and windows. Wayland desktops run one too, for older apps.
//
// It's the Linux counterpart of package win32. The protocol is spoken in Go
// (github.com/jezek/xgb), so nothing has to be installed and no C library can
// end the process.
package x11
