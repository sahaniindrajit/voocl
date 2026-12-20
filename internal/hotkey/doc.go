// Package hotkey turns global key presses into dictation events.
//
// Shortcut describes a key combination and can be parsed from settings. The
// matcher decides what each key press means and whether to hide it from the
// focused app; it has no OS calls, so it's tested on any system. Listener
// feeds it real key events: from a low-level keyboard hook on Windows, and from
// the X server on Linux.
//
// Modifier-only shortcuts such as Ctrl+Alt can't be registered with
// RegisterHotKey, which is why a hook is needed.
package hotkey
