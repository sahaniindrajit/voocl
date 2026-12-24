package activeapp

import (
	"bytes"
	"image/png"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/appicon"
	"github.com/sahaniindrajit/voocl/internal/win32/wintest"
)

func TestCurrentAndOpen(t *testing.T) {
	wintest.LockDesktop(t)
	wintest.StartTextBoxProcess(t)
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	file := filepath.Base(exe)
	want := App{ID: strings.ToLower(file), Name: strings.TrimSuffix(file, ".exe")}
	is := func(a App) bool {
		return a.ID == want.ID && a.Name == want.Name && strings.EqualFold(filepath.Base(a.IconAt), file)
	}
	if got, ok := Current(); !ok || !is(got) {
		t.Errorf("Current() = %+v, %v, want %+v", got, ok, want)
	}
	open := Open()
	if len(open) == 0 || !is(open[0]) {
		t.Errorf("Open() = %+v, want %+v first", open, want)
	}
	for i, a := range open {
		if slices.ContainsFunc(open[:i], func(b App) bool { return a.ID == b.ID }) {
			t.Errorf("Open() has %s twice", a.ID)
		}
	}
}

func TestDescription(t *testing.T) {
	root := os.Getenv("SystemRoot")
	if got := description(filepath.Join(root, "explorer.exe")); got != "Windows Explorer" {
		t.Errorf("description(explorer.exe) = %q", got)
	}
	if got := description(filepath.Join(root, "missing.exe")); got != "" {
		t.Errorf("description of a missing file = %q", got)
	}
}

func TestIcon(t *testing.T) {
	root := os.Getenv("SystemRoot")
	for _, program := range []string{"explorer.exe", `System32\cmd.exe`} {
		data, err := Icon(App{IconAt: filepath.Join(root, program)})
		if err != nil {
			t.Errorf("Icon(%s): %v", program, err)
			continue
		}
		if c, err := png.DecodeConfig(bytes.NewReader(data)); err != nil || c.Width < 32 || c.Width > appicon.Size {
			t.Errorf("Icon(%s) is %d pixels wide, %v", program, c.Width, err)
		}
	}
}

func TestMain(m *testing.M) {
	if wintest.IsTextBoxProcess() {
		wintest.RunTextBoxProcess()
		return
	}
	os.Exit(m.Run())
}
