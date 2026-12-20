package paste

import (
	"errors"
	"strings"
	"testing"
)

func TestSelection(t *testing.T) {
	tests := []struct {
		name    string
		sys     fakeSystem
		want    string
		wantErr error
	}{
		{"text", fakeSystem{selected: "two\r\nlines"}, "two\nlines", nil},
		{"nothing selected", fakeSystem{}, "", ErrNoSelection},
		{"only space", fakeSystem{selected: " \r\n"}, "", ErrNoSelection},
		{"too long", fakeSystem{selected: strings.Repeat("ü", MaxSelection+1)}, "", ErrSelectionTooLong},
		{"longest", fakeSystem{selected: strings.Repeat("ü", MaxSelection)}, strings.Repeat("ü", MaxSelection), nil},
		{"no app", fakeSystem{blocked: "desktop or taskbar is focused", selected: "x"}, "", ErrNoSelection},
		{"input blocked", fakeSystem{pasteErr: errFake, selected: "x"}, "", errFake},
		{"held keys", fakeSystem{heldPolls: 5, selected: "x"}, "x", nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			f := &tt.sys
			f.clipboard = "mine"
			p, _ := newTestPaster(f)
			got, err := p.Selection(t.Context())
			if got != tt.want || !errors.Is(err, tt.wantErr) {
				t.Errorf("Selection() = %.20q, %v, want %.20q, %v", got, err, tt.want, tt.wantErr)
			}
			if f.clipboard != "mine" {
				t.Errorf("clipboard = %.20q, want the user's", f.clipboard)
			}
		})
	}
}

func TestSelectionAfterPasteKeepsTheUsersClipboard(t *testing.T) {
	for _, selected := range []string{"text", ""} {
		f := &fakeSystem{clipboard: "mine", selected: selected}
		p, c := newTestPaster(f)
		if _, err := p.Paste(t.Context(), "ours"); err != nil {
			t.Fatal(err)
		}
		if got, err := p.Selection(t.Context()); got != selected || (err != nil) != (selected == "") {
			t.Errorf("Selection() = %q, %v, want %q", got, err, selected)
		}
		c.Advance(restoreDelay)
		if f.clipboard != "mine" {
			t.Errorf("selected %q: clipboard = %q, want mine", selected, f.clipboard)
		}
	}
}
