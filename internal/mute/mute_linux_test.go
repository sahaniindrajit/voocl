package mute

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// fakeTool puts a command line tool into an otherwise empty PATH. It keeps the
// speakers' state in the file it returns: 1 is muted.
func fakeTool(t *testing.T, name, script, muted string) (state string) {
	t.Helper()
	dir := t.TempDir()
	state = filepath.Join(dir, "state")
	if err := os.WriteFile(state, []byte(muted), 0o600); err != nil {
		t.Fatal(err)
	}
	script = "#!/bin/sh\nread -r muted < " + state + " || true\n" + script
	if err := os.WriteFile(filepath.Join(dir, name), []byte(strings.ReplaceAll(script, "STATE", state)), 0o700); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", dir)
	return state
}

func TestMuteSpeakers(t *testing.T) {
	tools := map[string]string{
		"pactl": `case "$1 $2" in
"get-default-sink ") echo speakers;;
"get-sink-mute speakers") [ "$muted" = 1 ] && echo "Mute: yes" || echo "Mute: no";;
"set-sink-mute speakers") printf "$3" > STATE;;
*) exit 1;;
esac`,
		"wpctl": `case "$1 $2" in
"inspect @DEFAULT_AUDIO_SINK@") echo "id 52, type PipeWire:Interface:Node";;
"get-volume 52") [ "$muted" = 1 ] && echo "Volume: 0.40 [MUTED]" || echo "Volume: 0.40";;
"set-mute 52") printf "$3" > STATE;;
*) exit 1;;
esac`,
	}
	for name, script := range tools {
		t.Run(name, func(t *testing.T) {
			state := fakeTool(t, name, script, "0")
			expect := func(want string) {
				t.Helper()
				if got, err := os.ReadFile(state); err != nil || string(got) != want {
					t.Errorf("muted = %s, %v, want %s", got, err, want)
				}
			}
			restore, err := muteSpeakers()
			if err != nil || restore == nil {
				t.Fatalf("muteSpeakers() = %v", err)
			}
			expect("1")
			if err := restore(); err != nil {
				t.Fatal(err)
			}
			expect("0")
		})
		t.Run(name+" muted already", func(t *testing.T) {
			fakeTool(t, name, script, "1")
			if restore, err := muteSpeakers(); err != nil || restore != nil {
				t.Errorf("muteSpeakers() = %v, want nothing to restore", err)
			}
		})
	}
}

func TestMuteSpeakersWithoutTools(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	if _, err := muteSpeakers(); !errors.Is(err, ErrUnsupported) {
		t.Errorf("muteSpeakers() = %v, want ErrUnsupported", err)
	}
	fakeTool(t, "pactl", "exit 1", "0")
	if restore, err := muteSpeakers(); err == nil || restore != nil {
		t.Error("a failing tool counts as success")
	}
}
