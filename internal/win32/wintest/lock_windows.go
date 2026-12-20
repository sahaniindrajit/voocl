package wintest

import (
	"os"
	"path/filepath"
	"testing"

	"golang.org/x/sys/windows"
)

// LockDesktop gives a test the keyboard, the clipboard and the foreground
// window until it ends. Go runs the tests of several packages at the same
// time, and there's only one of each. Call it before anything that has to be
// cleaned up while the desktop is still locked.
func LockDesktop(t testing.TB) {
	t.Helper()
	// Windows releases the lock even if the test crashes.
	f, err := os.OpenFile(filepath.Join(os.TempDir(), "voocl-test-desktop.lock"), os.O_CREATE|os.O_RDWR, 0o600)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = f.Close() }) // releases the lock
	if err := windows.LockFileEx(windows.Handle(f.Fd()), windows.LOCKFILE_EXCLUSIVE_LOCK, 0, 1, 0, new(windows.Overlapped)); err != nil {
		t.Fatalf("wait for the desktop: %v", err)
	}
}
