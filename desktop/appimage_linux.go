package desktop

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"

	"golang.org/x/sys/unix"
)

// appImage returns the file of the AppImage that Voocl runs from, or "". The
// system mounts it for as long as Voocl runs, at a different place every time.
func appImage() string {
	file, mount := os.Getenv("APPIMAGE"), os.Getenv("APPDIR")
	exe, err := os.Executable()
	// Programs that another AppImage starts inherit the variables.
	if err != nil || file == "" || mount == "" || !within(exe, mount) {
		return ""
	}
	return file
}

func within(path, folder string) bool {
	return strings.HasPrefix(path, filepath.Clean(folder)+string(filepath.Separator))
}

// withoutAppImage returns the environment as it was before the AppImage in
// mount changed it. Other programs can't work with Voocl's libraries.
func withoutAppImage(env []string, mount string) []string {
	if mount == "" {
		return env
	}
	own := []string{"APPDIR", "APPIMAGE", "ARGV0", "OWD", "GTK_DATA_PREFIX", "GTK_THEME", "GDK_BACKEND"}
	var kept []string
	for _, entry := range env {
		name, value, _ := strings.Cut(entry, "=")
		if slices.Contains(own, name) {
			continue
		}
		if strings.Contains(value, mount) {
			rest := slices.DeleteFunc(strings.Split(value, ":"), func(p string) bool { return p == "" || p == mount || within(p, mount) })
			if len(rest) == 0 {
				continue
			}
			entry = name + "=" + strings.Join(rest, ":")
		}
		kept = append(kept, entry)
	}
	return kept
}

// startOutside calls start, which starts a program that isn't part of Voocl.
// Voocl's own programs get an open file from the AppImage, and its files stay
// available until the last of them has ended. Others must not hold on to it.
func startOutside(start func() error) error {
	files, err := os.ReadDir("/proc/self/fd")
	if err != nil {
		return errors.Join(err, start())
	}
	for _, file := range files {
		fd, err := strconv.Atoi(file.Name())
		if err != nil || fd <= 2 { // the terminal is for everyone
			continue
		}
		flags, err := unix.FcntlInt(uintptr(fd), unix.F_GETFD, 0)
		if err != nil || flags&unix.FD_CLOEXEC != 0 {
			continue // closed in the meantime, or never passed on
		}
		unix.CloseOnExec(fd)
		defer unix.FcntlInt(uintptr(fd), unix.F_SETFD, flags) //nolint:errcheck // it fails if the file was closed, which is fine
	}
	return start()
}

// setAutostart registers Voocl to start when the user signs in, or not.
func (d *desktop) setAutostart(on bool) error {
	config, err := os.UserConfigDir()
	if err != nil {
		return fmt.Errorf("find config folder: %w", err)
	}
	exe := appImage()
	if exe == "" {
		if exe, err = os.Executable(); err != nil {
			return fmt.Errorf("find Voocl's program file: %w", err)
		}
	}
	return writeAutostart(filepath.Join(config, "autostart", appID+".desktop"), exe, on)
}

func writeAutostart(file, exe string, on bool) error {
	if !on {
		if err := os.Remove(file); err != nil && !os.IsNotExist(err) {
			return fmt.Errorf("stop starting with the system: %w", err)
		}
		return nil
	}
	quoted := strings.NewReplacer(`\`, `\\\\`, `"`, `\\"`, "`", "\\\\`", `$`, `\\$`, `%`, `%%`).Replace(exe)
	entry := fmt.Sprintf("[Desktop Entry]\nType=Application\nName=%s\nExec=\"%s\" %s\nIcon=%s\nTerminal=false\n", appName, quoted, BackgroundArg, appID)
	if err := os.MkdirAll(filepath.Dir(file), 0o700); err != nil {
		return fmt.Errorf("start with the system: %w", err)
	}
	if err := os.WriteFile(file, []byte(entry), 0o600); err != nil {
		return fmt.Errorf("start with the system: %w", err)
	}
	return nil
}

// updatesItself reports whether this copy can replace itself with a new
// version. Packages are updated by the system.
func updatesItself() bool { return appImage() != "" }

// updateFile is the name of the file in a release that replaces this one.
const updateFile = "voocl-linux-amd64.AppImage"
