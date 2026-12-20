// Package overlay shows the floating bar: a small pill above the taskbar that
// says what Voocl is doing.
//
// Everything is drawn in Go into an image, so the look can be tested on any
// system. On Windows a layered window shows that image without ever taking
// focus. There is no webview, so the bar appears at once and costs nothing
// while hidden.
//
//   - view.go: what the bar can show
//   - scene.go: layout and animation over time
//   - canvas.go: shapes and text
//   - window_windows.go: the window
package overlay
