package x11

import (
	"encoding/binary"
	"testing"
)

func entry(family uint16, address, display, name, data string) []byte {
	b := binary.BigEndian.AppendUint16(nil, family)
	for _, s := range []string{address, display, name, data} {
		b = append(binary.BigEndian.AppendUint16(b, uint16(len(s))), s...)
	}
	return b
}

func TestParseAuthority(t *testing.T) {
	const cookie = "MIT-MAGIC-COOKIE-1"
	var file []byte
	for _, e := range [][]byte{
		entry(256, "pc", "1", cookie, "\x01"),
		entry(256, "old-name", "0", cookie, "\x02"),
		entry(256, "pc", "0", "OTHER", "\x03"),
		entry(0, "\x7f\x00\x00\x01", "0", cookie, "\x04"),
		entry(256, "pc", "0", cookie, "\xab"),
		entry(65535, "", "", cookie, "\x05"),
	} {
		file = append(file, e...)
	}
	for _, tt := range []struct{ host, number, want string }{
		{"pc", "0", "ab"}, {"pc", "1", "01"}, {"pc", "7", "05"}, {"new-name", "1", "05"},
	} {
		if got := parseAuthority(file, tt.host, tt.number); got != tt.want {
			t.Errorf("cookie of %s on %s = %q, want %q", tt.number, tt.host, got, tt.want)
		}
	}
	if got := parseAuthority(entry(256, "old-name", "0", cookie, "\x02"), "pc", "0"); got != "02" {
		t.Errorf("cookie after renaming the computer = %q", got)
	}
	if got := parseAuthority(file[:20], "pc", "0"); got != "" {
		t.Errorf("cookie of a broken file = %q", got)
	}
}

func TestParseDisplay(t *testing.T) {
	for display, want := range map[string]string{":0": "0", ":12.0": "12", "unix:1": "1", "": "", "0": "", ":": "", "server:0": "", ":x": ""} {
		_, number, err := parseDisplay(display)
		if number != want || (err != nil) != (want == "") {
			t.Errorf("parseDisplay(%q) = %q, %v, want %q", display, number, err, want)
		}
	}
}
