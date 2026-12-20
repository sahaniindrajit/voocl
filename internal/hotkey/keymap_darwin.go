package hotkey

import "github.com/sahaniindrajit/voocl/internal/macos"

// keyCodes maps macOS's virtual key codes to the virtual-key codes shortcuts
// use on every system. macOS's codes name places on the keyboard, as on a US
// one.
var keyCodes = map[uint16]Key{
	0x00: 'A', 0x01: 'S', 0x02: 'D', 0x03: 'F', 0x04: 'H', 0x05: 'G', 0x06: 'Z', 0x07: 'X',
	0x08: 'C', 0x09: 'V', 0x0B: 'B', 0x0C: 'Q', 0x0D: 'W', 0x0E: 'E', 0x0F: 'R', 0x10: 'Y',
	0x11: 'T', 0x12: '1', 0x13: '2', 0x14: '3', 0x15: '4', 0x16: '6', 0x17: '5', 0x18: 0xBB,
	0x19: '9', 0x1A: '7', 0x1B: 0xBD, 0x1C: '8', 0x1D: '0', 0x1E: 0xDD, 0x1F: 'O', 0x20: 'U',
	0x21: 0xDB, 0x22: 'I', 0x23: 'P', 0x24: 0x0D, 0x25: 'L', 0x26: 'J', 0x27: 0xDE, 0x28: 'K',
	0x29: 0xBA, 0x2A: 0xDC, 0x2B: 0xBC, 0x2C: 0xBF, 0x2D: 'N', 0x2E: 'M', 0x2F: 0xBE, 0x30: 0x09,
	0x31: KeySpace, 0x32: 0xC0, 0x33: 0x08, 0x35: KeyEscape,
	0x41: 0x6E, 0x43: 0x6A, 0x45: 0x6B, 0x4B: 0x6F, 0x4E: 0x6D,
	0x52: vkNumpad0, 0x53: vkNumpad0 + 1, 0x54: vkNumpad0 + 2, 0x55: vkNumpad0 + 3, 0x56: vkNumpad0 + 4,
	0x57: vkNumpad0 + 5, 0x58: vkNumpad0 + 6, 0x59: vkNumpad0 + 7, 0x5B: vkNumpad0 + 8, 0x5C: vkNumpad0 + 9,
	0x7A: vkF1, 0x78: vkF1 + 1, 0x63: vkF1 + 2, 0x76: vkF1 + 3, 0x60: vkF1 + 4, 0x61: vkF1 + 5,
	0x62: vkF1 + 6, 0x64: vkF1 + 7, 0x65: vkF1 + 8, 0x6D: vkF1 + 9, 0x67: vkF1 + 10, 0x6F: vkF1 + 11,
	0x69: vkF1 + 12, 0x6B: vkF1 + 13, 0x71: vkF1 + 14, 0x6A: vkF1 + 15, 0x40: vkF1 + 16, 0x4F: vkF1 + 17,
	0x50: vkF1 + 18, 0x5A: vkF1 + 19,
	// Help is where PC keyboards have Insert.
	0x72: 0x2D, 0x73: 0x24, 0x74: 0x21, 0x75: 0x2E, 0x77: 0x23, 0x79: 0x22,
	0x7B: 0x25, 0x7C: 0x27, 0x7D: 0x28, 0x7E: 0x26,
}

// macModifiers are the modifiers. Command counts as Win, and Option as Alt.
// Each has a bit in the flags of key events that says whether it's down.
var macModifiers = map[uint16]struct {
	key  Key
	flag macos.Flags // set while any key of this kind is down
	side uint64      // set while this very key is down, if macOS reports it
}{
	macos.KeyShift: {0xA0, macos.FlagShift, 0x02}, macos.KeyRightShift: {0xA1, macos.FlagShift, 0x04},
	macos.KeyControl: {0xA2, macos.FlagControl, 0x01}, macos.KeyRightControl: {0xA3, macos.FlagControl, 0x2000},
	macos.KeyOption: {0xA4, macos.FlagOption, 0x20}, macos.KeyRightOption: {0xA5, macos.FlagOption, 0x40},
	macos.KeyCommand: {0x5B, macos.FlagCommand, 0x08}, macos.KeyRightCommand: {0x5C, macos.FlagCommand, 0x10},
}

// sideFlags are all the bits that tell left and right keys apart. Events that
// apps make up often lack them.
const sideFlags = 0x01 | 0x02 | 0x04 | 0x08 | 0x10 | 0x20 | 0x40 | 0x2000

// keyOf returns the key for a key code, or 0 if shortcuts can't use it.
func keyOf(code uint16) Key {
	if m, ok := macModifiers[code]; ok {
		return m.key
	}
	return keyCodes[code]
}

// codeOf returns the key code of a key, or false if there's none.
func codeOf(key Key) (uint16, bool) {
	for code, m := range macModifiers {
		if m.key == key {
			return code, true
		}
	}
	for code, k := range keyCodes {
		if k == key {
			return code, true
		}
	}
	return 0, false
}

// modifierDown reports whether the modifier with this code is down, after a
// change of the flags.
func modifierDown(code uint16, flags uint64) bool {
	m := macModifiers[code]
	if flags&sideFlags != 0 {
		return flags&m.side != 0
	}
	return flags&uint64(m.flag) != 0
}
