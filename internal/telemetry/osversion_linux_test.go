package telemetry

import "testing"

func TestParseRelease(t *testing.T) {
	for text, want := range map[string]string{
		"NAME=\"Ubuntu\"\nVERSION_ID=\"24.04\"\nID=ubuntu\nID_LIKE=debian\n": "ubuntu 24.04",
		"ID=arch\n": "arch", "ID='fedora'\nVERSION_ID=42": "fedora 42", "": "",
	} {
		if got := parseRelease(text); got != want {
			t.Errorf("parseRelease(%q) = %q, want %q", text, got, want)
		}
	}
}
