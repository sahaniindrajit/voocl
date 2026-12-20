// Package x11test gives tests an X server of their own, without a screen, so
// they never press keys on the desktop of whoever runs them.
package x11test

import (
	"bufio"
	"context"
	"os"
	"os/exec"
	"strings"
	"testing"

	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

// Start starts a server, makes it the test's $DISPLAY and returns a connection
// to it. Without Xvfb the test is skipped.
func Start(t *testing.T) *x11.Conn {
	t.Helper()
	if _, err := exec.LookPath("Xvfb"); err != nil {
		t.Skip("Xvfb isn't installed")
	}
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = r.Close() }() // nothing more to read
	// The server has to outlive the test's context, which ends before cleanups.
	cmd := exec.CommandContext(context.WithoutCancel(t.Context()), "Xvfb", "-displayfd", "3", "-screen", "0", "1280x800x24", "-nolisten", "tcp", "-noreset")
	cmd.ExtraFiles = []*os.File{w}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = cmd.Process.Kill() // fails only if it crashed
		_ = cmd.Wait()         // always "killed"
	})
	if err := w.Close(); err != nil {
		t.Fatal(err)
	}
	number, err := bufio.NewReader(r).ReadString('\n')
	if err != nil {
		t.Fatalf("Xvfb didn't start: %v", err)
	}
	t.Setenv("DISPLAY", ":"+strings.TrimSpace(number))
	t.Setenv("XAUTHORITY", "/dev/null")
	return Connect(t)
}

// Connect opens one more connection to the test's server.
func Connect(t *testing.T) *x11.Conn {
	t.Helper()
	c, err := x11.Connect(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(c.Close)
	return c
}

// Press holds keys down, as the user would.
func Press(t *testing.T, c *x11.Conn, syms ...xproto.Keysym) { t.Helper(); send(t, c, true, syms) }

// Release lets go of keys.
func Release(t *testing.T, c *x11.Conn, syms ...xproto.Keysym) { t.Helper(); send(t, c, false, syms) }

func send(t *testing.T, c *x11.Conn, down bool, syms []xproto.Keysym) {
	t.Helper()
	keyboard, err := c.Keyboard()
	if err != nil {
		t.Fatal(err)
	}
	for _, sym := range syms {
		code, ok := keyboard.Find(sym)
		if !ok {
			t.Fatalf("no key for keysym %#x", sym)
		}
		if err := c.SendKey(code, down); err != nil {
			t.Fatal(err)
		}
	}
}
