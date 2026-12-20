package desktop

import (
	"os"
	"path/filepath"
	"testing"
)

func TestLocalFolder(t *testing.T) {
	t.Setenv("HOME", "/home/me")
	for set, want := range map[string]string{"": "/home/me/.local/share", "/data": "/data", "relative": "/home/me/.local/share"} {
		t.Setenv("XDG_DATA_HOME", set)
		if got, err := localFolder(); err != nil || got != want {
			t.Errorf("localFolder() with %q = %q, %v, want %q", set, got, err, want)
		}
	}
}

func TestExtendEnv(t *testing.T) {
	const name = "VOOCL_TEST"
	for old, want := range map[string]string{"": "a,b", "old": "old,a,b"} {
		t.Setenv(name, old)
		if err := extendEnv(name, "a,b"); err != nil || os.Getenv(name) != want {
			t.Errorf("extendEnv() of %q = %q, %v, want %q", old, os.Getenv(name), err, want)
		}
	}
}

func TestCheckSandbox(t *testing.T) {
	const variable = "WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS"
	for script, want := range map[string]string{"exit 0": "", "exit 1": "1"} {
		dir := t.TempDir()
		if err := os.WriteFile(filepath.Join(dir, "bwrap"), []byte("#!/bin/sh\n"+script+"\n"), 0o700); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PATH", dir)
		t.Setenv(variable, "")
		if err := checkSandbox(); (err != nil) != (want != "") {
			t.Errorf("%s: checkSandbox() = %v", script, err)
		}
		if got := os.Getenv(variable); got != want {
			t.Errorf("%s: %s = %q, want %q", script, variable, got, want)
		}
	}
}
