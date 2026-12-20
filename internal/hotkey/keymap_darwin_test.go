package hotkey

import (
	"testing"

	"github.com/sahaniindrajit/voocl/internal/macos"
)

func TestKeyOf(t *testing.T) {
	for code, want := range map[uint16]string{
		0x00: "A", 0x06: "Z", 0x1D: "0", 0x31: "Space", 0x35: "Esc", 0x7A: "F1", 0x6F: "F12",
		0x5A: "F20", 0x52: "Num0", 0x2C: "/", 0x72: "Insert", 0x7E: "Up",
	} {
		if got := keyOf(code).String(); got != want {
			t.Errorf("keyOf(%#x) = %q, want %q", code, got, want)
		}
		if back, ok := codeOf(keyOf(code)); !ok || back != code {
			t.Errorf("codeOf(%s) = %#x, %t, want %#x", want, back, ok, code)
		}
	}
	for _, code := range []uint16{0x39, 0x3F, 0x0A, 0x47} { // Caps Lock, Fn, §, keypad Clear
		if key := keyOf(code); key != 0 {
			t.Errorf("keyOf(%#x) = %s, want none", code, key)
		}
	}
}

func TestModifiers(t *testing.T) {
	for code, want := range map[uint16]Modifiers{
		macos.KeyControl: ModCtrl, macos.KeyRightControl: ModCtrl, macos.KeyOption: ModAlt,
		macos.KeyRightOption: ModAlt, macos.KeyShift: ModShift, macos.KeyCommand: ModWin,
	} {
		if got := modifierKeys[keyOf(code)]; got != want {
			t.Errorf("modifier of %#x = %v, want %v", code, got, want)
		}
	}
}

func TestModifierDown(t *testing.T) {
	tests := []struct {
		name  string
		code  uint16
		flags uint64
		want  bool
	}{
		{"left control down", macos.KeyControl, uint64(macos.FlagControl) | 0x01, true},
		{"right control down, left up", macos.KeyControl, uint64(macos.FlagControl) | 0x2000, false},
		{"right control down", macos.KeyRightControl, uint64(macos.FlagControl) | 0x2000, true},
		{"made up by an app", macos.KeyOption, uint64(macos.FlagOption), true},
		{"released by an app", macos.KeyOption, uint64(macos.FlagControl), false},
		{"last one released", macos.KeyCommand, 0, false},
	}
	for _, tt := range tests {
		if got := modifierDown(tt.code, tt.flags); got != tt.want {
			t.Errorf("%s: modifierDown() = %t, want %t", tt.name, got, tt.want)
		}
	}
}
