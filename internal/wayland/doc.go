// Package wayland speaks the Wayland protocol on Linux, as far as Voocl needs
// it: which app has the focus, through KDE Plasma's extension for taskbars, and
// the clipboard and the selected text, through the data control extension
// that KDE Plasma and wlroots desktops offer. GNOME doesn't offer it, but it
// keeps the clipboard of its X server in step with its own.
//
// The protocol is spoken in Go, so no C library is needed. Package waylandtest
// is a desktop for tests.
package wayland
