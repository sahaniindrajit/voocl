package desktop

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"golang.org/x/sys/unix"
)

func TestWithoutAppImage(t *testing.T) {
	const mount = "/tmp/.mount_vooclX"
	env := []string{
		"HOME=/home/me", "PATH=" + mount + "/usr/bin:/usr/bin:/bin", "LD_LIBRARY_PATH=" + mount + "/usr/lib:" + mount + "/usr/lib64",
		"APPIMAGE=/home/me/voocl.AppImage", "APPDIR=" + mount, "GDK_BACKEND=x11", "EMPTY=", "URL=https://example.com:8080/a",
	}
	want := []string{"HOME=/home/me", "PATH=/usr/bin:/bin", "EMPTY=", "URL=https://example.com:8080/a"}
	if got := withoutAppImage(env, mount); !slices.Equal(got, want) {
		t.Errorf("withoutAppImage() = %q, want %q", got, want)
	}
	if got := withoutAppImage(env, ""); !slices.Equal(got, env) {
		t.Errorf("the environment changed without an AppImage: %q", got)
	}
}

func TestAppImage(t *testing.T) {
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("APPIMAGE", "/home/me/voocl.AppImage")
	for mount, want := range map[string]string{filepath.Dir(exe): "/home/me/voocl.AppImage", "/tmp/.mount_other": "", "": ""} {
		t.Setenv("APPDIR", mount)
		if got := appImage(); got != want {
			t.Errorf("appImage() with APPDIR=%q = %q, want %q", mount, got, want)
		}
	}
}

func TestStartOutside(t *testing.T) {
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	defer r.Close()
	defer w.Close()
	// What the AppImage passes on is open for the programs Voocl starts.
	fd := int(w.Fd())
	if _, err := unix.FcntlInt(uintptr(fd), unix.F_SETFD, 0); err != nil {
		t.Fatal(err)
	}
	passedOn := func() bool {
		return exec.CommandContext(t.Context(), "test", "-e", fmt.Sprintf("/proc/self/fd/%d", fd)).Run() == nil
	}
	if !passedOn() {
		t.Fatal("the test's own file isn't passed on")
	}
	err = startOutside(func() error {
		if passedOn() {
			t.Error("another program gets the file")
		}
		return os.ErrInvalid
	})
	if !errors.Is(err, os.ErrInvalid) {
		t.Errorf("startOutside() = %v, want the error of start", err)
	}
	if !passedOn() {
		t.Error("Voocl's own programs don't get the file any more")
	}
}

func TestWriteAutostart(t *testing.T) {
	file := filepath.Join(t.TempDir(), "autostart", "voocl.desktop")
	if err := writeAutostart(file, "/home/me/My $Apps/100%/voocl", true); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(file)
	if err != nil {
		t.Fatal(err)
	}
	if want := `Exec="/home/me/My \\$Apps/100%%/voocl" --background` + "\n"; !strings.Contains(string(data), want) {
		t.Errorf("the entry is %s, want %s in it", data, want)
	}
	for range 2 { // switching it off twice is fine
		if err := writeAutostart(file, "", false); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Errorf("the entry is still there: %v", err)
	}
}
