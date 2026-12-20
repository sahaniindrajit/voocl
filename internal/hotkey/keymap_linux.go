package hotkey

import (
	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

// keysyms maps the keys that aren't characters to virtual-key codes, which
// shortcuts use on every system.
var keysyms = map[xproto.Keysym]Key{
	0xFF1B: KeyEscape, x11.SymReturn: 0x0D, 0xFF09: 0x09, 0xFF08: 0x08,
	x11.SymInsert: 0x2D, 0xFFFF: 0x2E, 0xFF50: 0x24, 0xFF57: 0x23, 0xFF55: 0x21, 0xFF56: 0x22,
	0xFF51: 0x25, 0xFF52: 0x26, 0xFF53: 0x27, 0xFF54: 0x28, 0xFF13: 0x13, 0xFF14: 0x91,
	0xFFE5: 0x14, 0xFF67: 0x5D,
	x11.SymShiftL: 0xA0, x11.SymShiftR: 0xA1, x11.SymControlL: 0xA2, x11.SymControlR: 0xA3,
	x11.SymAltL: 0xA4, x11.SymAltR: 0xA5, x11.SymSuperL: 0x5B, x11.SymSuperR: 0x5C,
}

const (
	symF1      xproto.Keysym = 0xFFBE
	symNumpad0 xproto.Keysym = 0xFFB0
	symAltGr   xproto.Keysym = 0xFE03

	// The main block of a keyboard, which keyboards with another alphabet
	// share.
	rowQ, rowA, rowZ = 24, 38, 52
)

// keyOf returns the key for a keycode, or 0 if shortcuts can't use it. syms is
// what the key means in the user's layout.
func keyOf(code byte, syms []xproto.Keysym) Key {
	for _, sym := range syms {
		if sym == symAltGr {
			return 0 // it types characters, so it isn't Alt
		}
		if key := keyOfSym(sym); key != 0 {
			return key
		}
	}
	for start, letters := range map[byte]string{rowQ: "QWERTYUIOP", rowA: "ASDFGHJKL", rowZ: "ZXCVBNM"} {
		if i := int(code) - int(start); i >= 0 && i < len(letters) {
			return Key(letters[i])
		}
	}
	return 0
}

func keyOfSym(sym xproto.Keysym) Key {
	switch {
	case sym >= 'a' && sym <= 'z':
		return Key(sym - 'a' + 'A')
	case sym >= 'A' && sym <= 'Z', sym >= '0' && sym <= '9':
		return Key(sym)
	case sym >= symF1 && sym < symF1+fKeyCount:
		return vkF1 + Key(sym-symF1)
	case sym >= symNumpad0 && sym <= symNumpad0+9:
		return vkNumpad0 + Key(sym-symNumpad0)
	case sym == ' ':
		return KeySpace
	case sym > ' ' && sym < 0x7F:
		for _, n := range namedKeys {
			if n.name == string(rune(sym)) {
				return n.key
			}
		}
	}
	return keysyms[sym]
}

// The mouse buttons shortcuts can use, with their numbers in X.
var buttons = map[byte]Key{2: MouseMiddle, 8: Mouse4, 9: Mouse5}

// masks are the modifiers in the server's terms.
var masks = []struct {
	mod  Modifiers
	mask uint16
}{
	{ModCtrl, xproto.ModMaskControl}, {ModAlt, xproto.ModMask1}, {ModShift, xproto.ModMaskShift}, {ModWin, xproto.ModMask4},
}

func maskOf(mods Modifiers) uint16 {
	var mask uint16
	for _, m := range masks {
		if mods&m.mod != 0 {
			mask |= m.mask
		}
	}
	return mask
}
