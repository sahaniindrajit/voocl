package mute

import (
	"errors"
	"os"
	"testing"
)

// osascript answers the two scripts muteSpeakers runs, like macOS does.
const osascript = `case "$2" in
"output muted of (get volume settings)") case "$muted" in 1) echo true;; 0) echo false;; *) echo missing value;; esac;;
"set volume output muted true") printf 1 > STATE;;
"set volume output muted false") printf 0 > STATE;;
*) exit 1;;
esac`

func TestMuteSpeakers(t *testing.T) {
	state := fakeTool(t, "osascript", osascript, "0")
	restore, err := muteSpeakers()
	if err != nil || restore == nil {
		t.Fatalf("muteSpeakers() = %v", err)
	}
	if got, _ := os.ReadFile(state); string(got) != "1" {
		t.Errorf("muted = %s, want 1", got)
	}
	if err := restore(); err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(state); string(got) != "0" {
		t.Errorf("muted = %s after restoring, want 0", got)
	}
}

func TestMuteSpeakersAlready(t *testing.T) {
	for muted, want := range map[string]error{"1": nil, "x": ErrUnsupported} {
		fakeTool(t, "osascript", osascript, muted)
		if restore, err := muteSpeakers(); !errors.Is(err, want) || restore != nil {
			t.Errorf("muted %s: muteSpeakers() = %v, want %v and nothing to restore", muted, err, want)
		}
	}
	fakeTool(t, "osascript", "exit 1", "0")
	if restore, err := muteSpeakers(); err == nil || restore != nil {
		t.Error("a failing osascript counts as success")
	}
}
