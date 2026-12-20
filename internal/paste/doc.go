// Package paste puts text into the focused app.
//
// It borrows the clipboard: the text goes on it, Ctrl+V is sent, and the
// previous contents are put back shortly after. When pasting isn't possible,
// the text stays on the clipboard so it's never lost.
//
// Paster holds the logic and is tested on any system. The Windows parts are
// behind the system interface.
package paste
