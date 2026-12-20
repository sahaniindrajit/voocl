package hotkey

import (
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"
)

// symNames are the names of keys that aren't letters, digits or function keys,
// from xkbcommon.
var symNames = map[Key]string{
	KeySpace: "space", KeyEscape: "Escape", 0x0D: "Return", 0x09: "Tab", 0x08: "BackSpace",
	0x2D: "Insert", 0x2E: "Delete", 0x24: "Home", 0x23: "End", 0x21: "Page_Up", 0x22: "Page_Down",
	0x25: "Left", 0x26: "Up", 0x27: "Right", 0x28: "Down", 0x13: "Pause", 0x91: "Scroll_Lock", 0x5D: "Menu",
	0xBA: "semicolon", 0xBB: "equal", 0xBC: "comma", 0xBD: "minus", 0xBE: "period", 0xBF: "slash", 0xC0: "grave",
	0xDB: "bracketleft", 0xDC: "backslash", 0xDD: "bracketright", 0xDE: "apostrophe",
}

func symName(k Key) string {
	switch {
	case k >= 'A' && k <= 'Z':
		return strings.ToLower(k.String())
	case k >= '0' && k <= '9', k.isFunctionKey():
		return k.String()
	case k >= vkNumpad0 && k <= vkNumpad0+9:
		return fmt.Sprintf("KP_%d", k-vkNumpad0)
	}
	return symNames[k]
}

// trigger returns a shortcut the way desktops read it, such as
// "CTRL+ALT+space", or "" if they can't use it.
func trigger(s Shortcut) string {
	key := symName(s.Key)
	if key == "" {
		return ""
	}
	var parts []string
	for _, m := range []struct {
		mod  Modifiers
		name string
	}{{ModCtrl, "CTRL"}, {ModAlt, "ALT"}, {ModShift, "SHIFT"}, {ModWin, "LOGO"}} {
		if s.Mods&m.mod != 0 {
			parts = append(parts, m.name)
		}
	}
	return strings.Join(append(parts, key), "+")
}

// gtkTrigger is how GNOME describes a shortcut: "Press <Control><Alt>space",
// with the first word in the user's language.
var gtkTrigger = regexp.MustCompile(`((?:<\w+>)+)(\w+)$`)

// readable returns a desktop's description of a shortcut the way Voocl writes
// them, such as "Ctrl+Alt+Space". What it can't read stays as it is.
func readable(description string) string {
	m := gtkTrigger.FindStringSubmatch(description)
	if m == nil {
		return strings.TrimPrefix(description, "Press ")
	}
	var parts []string
	for mod := range strings.SplitSeq(strings.Trim(m[1], "<>"), "><") {
		switch mod {
		case "Control", "Primary", "Ctrl":
			mod = "Ctrl"
		case "Super", "Meta", "Hyper", "Shift", "Alt":
		default:
			return description
		}
		parts = append(parts, mod)
	}
	return strings.Join(append(parts, keyName(m[2])), "+")
}

// keyName returns Voocl's name of a key for its name from xkbcommon.
func keyName(sym string) string {
	for key, name := range symNames {
		if strings.EqualFold(name, sym) {
			return key.String()
		}
	}
	if utf8.RuneCountInString(sym) == 1 {
		return strings.ToUpper(sym)
	}
	return strings.ReplaceAll(sym, "_", " ")
}
