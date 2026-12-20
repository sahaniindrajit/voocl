package hotkey

import (
	"errors"
	"testing"
)

func TestParse(t *testing.T) {
	tests := []struct {
		text string
		want Shortcut
		str  string // canonical form, when it differs from text
	}{
		{"Ctrl+Alt", Shortcut{Mods: ModCtrl | ModAlt}, ""},
		{"Ctrl+Alt+Space", Shortcut{Mods: ModCtrl | ModAlt, Key: KeySpace}, ""},
		{"Alt+Shift+Z", Shortcut{Mods: ModAlt | ModShift, Key: 'Z'}, ""},
		{"Ctrl+Win", Shortcut{Mods: ModCtrl | ModWin}, ""},
		{"Ctrl+Win+Space", Shortcut{Mods: ModCtrl | ModWin, Key: KeySpace}, ""},
		{" alt + CTRL + f9 ", Shortcut{Mods: ModCtrl | ModAlt, Key: 0x78}, "Ctrl+Alt+F9"},
		{"F13", Shortcut{Key: 0x7C}, ""},
		{"Ctrl+Num5", Shortcut{Mods: ModCtrl, Key: 0x65}, ""},
		{"Ctrl+;", Shortcut{Mods: ModCtrl, Key: 0xBA}, ""},
		{"Mouse4", Shortcut{Key: Mouse4}, ""},
		{"Ctrl+3", Shortcut{Mods: ModCtrl, Key: '3'}, ""},
	}
	for _, tt := range tests {
		t.Run(tt.text, func(t *testing.T) {
			got, err := Parse(tt.text)
			if err != nil {
				t.Fatalf("Parse() = %v", err)
			}
			if got != tt.want {
				t.Errorf("Parse() = %+v, want %+v", got, tt.want)
			}
			want := tt.str
			if want == "" {
				want = tt.text
			}
			if got.String() != want {
				t.Errorf("String() = %q, want %q", got.String(), want)
			}
		})
	}
}

func TestParseErrors(t *testing.T) {
	for _, text := range []string{"", "  ", "Ctrl", "A", "Shift+A", "Space", "Ctrl+Foo", "Ctrl+A+B", "Ctrl++", "Esc", "Ctrl+Esc", "F25", "CapsLock"} {
		t.Run(text, func(t *testing.T) {
			if s, err := Parse(text); !errors.Is(err, ErrInvalidShortcut) {
				t.Errorf("Parse() = %+v, %v, want ErrInvalidShortcut", s, err)
			}
		})
	}
}

func TestEveryNamedKeyRoundTrips(t *testing.T) {
	for k := Key(1); k < 256; k++ {
		name := k.String()
		if name == "" {
			continue
		}
		if got, ok := parseKey(name); !ok || got != k {
			t.Errorf("parseKey(%q) = %#x, %v, want %#x", name, got, ok, k)
		}
	}
}

func TestUsedFor(t *testing.T) {
	tests := []struct {
		text string
		want string
	}{
		{"Ctrl+C", "Copy"},
		{"Win+H", "Windows voice typing"},
		{"Ctrl+Win+D", "New desktop"},
		{"Ctrl+Alt", ""},
		{"Ctrl+Alt+Space", ""},
		{"Alt+Shift+Z", ""},
	}
	for _, tt := range tests {
		s, err := Parse(tt.text)
		if err != nil {
			t.Fatal(err)
		}
		if got := s.UsedFor(); got != tt.want {
			t.Errorf("UsedFor(%s) = %q, want %q", tt.text, got, tt.want)
		}
	}
}
