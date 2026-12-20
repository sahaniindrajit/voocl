package hotkey

import (
	"errors"
	"fmt"
	"strings"
)

// ErrInvalidShortcut is returned for shortcuts that can't be parsed or used.
var ErrInvalidShortcut = errors.New("invalid shortcut")

// Modifiers is a set of modifier keys. Left and right keys count the same.
type Modifiers uint8

// Modifier keys.
const (
	ModCtrl Modifiers = 1 << iota
	ModAlt
	ModShift
	ModWin
)

// Key is a Windows virtual-key code. Mouse buttons have codes too.
type Key uint16

// Keys with a special meaning in the matcher.
const (
	KeyEscape Key = 0x1B
	KeySpace  Key = 0x20
)

// Mouse buttons that can be used in shortcuts.
const (
	MouseMiddle Key = 0x04
	Mouse4      Key = 0x05
	Mouse5      Key = 0x06
)

// Shortcut is a key combination. Key is 0 for modifier-only shortcuts.
type Shortcut struct {
	Mods Modifiers
	Key  Key
}

var modifierNames = []struct {
	mod  Modifiers
	name string
}{
	{ModCtrl, "Ctrl"},
	{ModWin, "Win"},
	{ModAlt, "Alt"},
	{ModShift, "Shift"},
}

// namedKeys lists keys other than letters, digits and function keys.
var namedKeys = []struct {
	key  Key
	name string
}{
	{KeySpace, "Space"}, {KeyEscape, "Esc"}, {0x0D, "Enter"}, {0x09, "Tab"}, {0x08, "Backspace"},
	{0x2D, "Insert"}, {0x2E, "Delete"}, {0x24, "Home"}, {0x23, "End"}, {0x21, "PageUp"}, {0x22, "PageDown"},
	{0x25, "Left"}, {0x26, "Up"}, {0x27, "Right"}, {0x28, "Down"}, {0x13, "Pause"}, {0x91, "ScrollLock"},
	{0x14, "CapsLock"}, {0x5D, "Menu"},
	{0xBA, ";"}, {0xBB, "="}, {0xBC, ","}, {0xBD, "-"}, {0xBE, "."}, {0xBF, "/"}, {0xC0, "`"},
	{0xDB, "["}, {0xDC, "\\"}, {0xDD, "]"}, {0xDE, "'"},
	{MouseMiddle, "MouseMiddle"}, {Mouse4, "Mouse4"}, {Mouse5, "Mouse5"},
}

const (
	vkF1      = 0x70
	vkNumpad0 = 0x60
	fKeyCount = 24
)

// IsMouse reports whether k is a mouse button.
func (k Key) IsMouse() bool {
	return k >= MouseMiddle && k <= Mouse5
}

func (k Key) isFunctionKey() bool {
	return k >= vkF1 && k < vkF1+fKeyCount
}

// String returns the key's name as used in settings, or "" if it has none.
func (k Key) String() string {
	switch {
	case k >= 'A' && k <= 'Z', k >= '0' && k <= '9':
		return string(rune(k))
	case k.isFunctionKey():
		return fmt.Sprintf("F%d", k-vkF1+1)
	case k >= vkNumpad0 && k <= vkNumpad0+9:
		return fmt.Sprintf("Num%d", k-vkNumpad0)
	}
	for _, n := range namedKeys {
		if n.key == k {
			return n.name
		}
	}
	return ""
}

func parseKey(name string) (Key, bool) {
	upper := strings.ToUpper(name)
	if len(upper) == 1 && (upper[0] >= 'A' && upper[0] <= 'Z' || upper[0] >= '0' && upper[0] <= '9') {
		return Key(upper[0]), true
	}
	for _, n := range namedKeys {
		if strings.EqualFold(n.name, name) {
			return n.key, true
		}
	}
	for i := range Key(fKeyCount) {
		if strings.EqualFold((vkF1 + i).String(), name) {
			return vkF1 + i, true
		}
	}
	for i := range Key(10) {
		if strings.EqualFold((vkNumpad0 + i).String(), name) {
			return vkNumpad0 + i, true
		}
	}
	return 0, false
}

// Parse reads a shortcut such as "Ctrl+Alt+Space". Names are
// case-insensitive.
func Parse(text string) (Shortcut, error) {
	var s Shortcut
	if strings.TrimSpace(text) == "" {
		return s, fmt.Errorf("%w: empty", ErrInvalidShortcut)
	}
	for part := range strings.SplitSeq(text, "+") {
		name := strings.TrimSpace(part)
		if mod, ok := parseModifier(name); ok {
			s.Mods |= mod
			continue
		}
		key, ok := parseKey(name)
		if !ok {
			return Shortcut{}, fmt.Errorf("%w: unknown key %q", ErrInvalidShortcut, name)
		}
		if s.Key != 0 {
			return Shortcut{}, fmt.Errorf("%w: more than one key in %q", ErrInvalidShortcut, text)
		}
		s.Key = key
	}
	if err := s.Validate(); err != nil {
		return Shortcut{}, err
	}
	return s, nil
}

func parseModifier(name string) (Modifiers, bool) {
	for _, m := range modifierNames {
		if strings.EqualFold(m.name, name) {
			return m.mod, true
		}
	}
	return 0, false
}

// Validate rejects shortcuts that would get in the way of normal typing:
// a single modifier, or a plain key without Ctrl, Alt or Win.
func (s Shortcut) Validate() error {
	if s.Key == 0 {
		if s.Mods.count() < 2 {
			return fmt.Errorf("%w: use at least two keys", ErrInvalidShortcut)
		}
		return nil
	}
	if s.Key.String() == "" {
		return fmt.Errorf("%w: unsupported key", ErrInvalidShortcut)
	}
	if s.Key == KeyEscape {
		return fmt.Errorf("%w: Esc always cancels a dictation", ErrInvalidShortcut)
	}
	standalone := s.Key.isFunctionKey() || s.Key.IsMouse() || s.Key == 0x13 || s.Key == 0x91
	if s.Mods&(ModCtrl|ModAlt|ModWin) == 0 && !standalone {
		return fmt.Errorf("%w: add Ctrl, Alt or Win", ErrInvalidShortcut)
	}
	return nil
}

func (m Modifiers) count() int {
	n := 0
	for ; m != 0; m &= m - 1 {
		n++
	}
	return n
}

// String returns the shortcut as written in settings.
func (s Shortcut) String() string {
	var parts []string
	for _, m := range modifierNames {
		if s.Mods&m.mod != 0 {
			parts = append(parts, m.name)
		}
	}
	if s.Key != 0 {
		parts = append(parts, s.Key.String())
	}
	return strings.Join(parts, "+")
}

// knownShortcuts are combinations Windows or most apps already use.
var knownShortcuts = map[string]string{
	"Ctrl+C": "Copy", "Ctrl+V": "Paste", "Ctrl+X": "Cut", "Ctrl+Z": "Undo", "Ctrl+Y": "Redo",
	"Ctrl+A": "Select all", "Ctrl+S": "Save", "Ctrl+F": "Find", "Ctrl+P": "Print", "Ctrl+N": "New",
	"Ctrl+O": "Open", "Ctrl+T": "New tab", "Ctrl+W": "Close tab", "Ctrl+Shift+T": "Reopen closed tab",
	"Ctrl+Shift+Esc": "Task Manager", "Ctrl+Alt+Delete": "Windows security screen",
	"Alt+Tab": "Switch windows", "Alt+F4": "Close window", "Alt+Space": "Window menu",
	"Win+D": "Show desktop", "Win+E": "File Explorer", "Win+L": "Lock screen", "Win+R": "Run",
	"Win+V": "Clipboard history", "Win+H": "Windows voice typing", "Win+Space": "Switch keyboard layout",
	"Win+Tab": "Task view", "Win+Shift+S": "Screenshot", "Win+S": "Search", "Win+I": "Windows Settings",
	"Win+A": "Quick settings", "Win+N": "Notifications", "Win+X": "Quick link menu", "Win+Ctrl+D": "New desktop",
	"Alt+Shift": "Switch keyboard layout", "Ctrl+Shift": "Switch keyboard layout", "Win+Alt": "Game Bar shortcuts",
}

// UsedFor returns what Windows or most apps already use the shortcut for, or
// "" if nothing is known.
func (s Shortcut) UsedFor() string {
	for text, use := range knownShortcuts {
		var known Shortcut
		for part := range strings.SplitSeq(text, "+") {
			if mod, ok := parseModifier(part); ok {
				known.Mods |= mod
			} else if key, ok := parseKey(part); ok {
				known.Key = key
			}
		}
		if known == s {
			return use
		}
	}
	return ""
}
