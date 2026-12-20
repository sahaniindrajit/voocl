//go:build linux || darwin

package mute

import (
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
