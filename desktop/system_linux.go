package desktop

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

// localFolder is where programs keep data that isn't configuration. The cache
// folder is no place for the speech model: cleaning tools empty it.
func localFolder() (string, error) {
	if dir := os.Getenv("XDG_DATA_HOME"); filepath.IsAbs(dir) {
		return dir, nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, ".local", "share"), nil
}

// prepareWebView changes the environment for GTK and WebKit, so it must be
// called before anything else runs. A returned error is the reason why the
// page isn't in a sandbox.
func prepareWebView() error {
	// OpenGL and Vulkan drivers take up to 100 MB, and the page is still most of
	// the time. The first variable is for GTK 4.14, the second for newer ones.
	err := errors.Join(extendEnv("GDK_DEBUG", "gl-disable,vulkan-disable"), extendEnv("GDK_DISABLE", "gl,vulkan"))
	return errors.Join(err, checkSandbox())
}

func extendEnv(name, value string) error {
	if old := os.Getenv(name); old != "" {
		value = old + "," + value
	}
	return os.Setenv(name, value)
}

// checkSandbox makes sure that the system lets WebKit put the page into a
// sandbox. Some systems don't, such as Ubuntu 24.04 for apps that weren't
// installed as a package, and WebKit then ends the whole process. The page is
// part of Voocl and loads nothing from elsewhere, so it's shown without a
// sandbox there.
func checkSandbox() error {
	const noSandbox = "WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS"
	if os.Getenv(noSandbox) != "" {
		return nil // the user knows
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	// What WebKit does first. In some containers, the new /proc fails.
	reason := exec.CommandContext(ctx, "bwrap", "--unshare-user", "--unshare-pid", "--ro-bind", "/", "/", "--proc", "/proc", "true").Run()
	if reason == nil {
		return nil
	}
	return errors.Join(reason, os.Setenv(noSandbox, "1"))
}

// OpenLink opens a web address in the browser. The browser must not inherit
// what prepareWebView set.
func (d *desktop) OpenLink(ctx context.Context, url string) error {
	cmd := exec.CommandContext(context.WithoutCancel(ctx), "xdg-open", url) //nolint:gosec // services.About only lets web addresses through
	cmd.Env = withoutAppImage(d.environment, os.Getenv("APPDIR"))
	if err := startOutside(cmd.Start); err != nil {
		return fmt.Errorf("open a link: %w", err)
	}
	go func() {
		if err := cmd.Wait(); err != nil {
			d.log.Warn("open a link", "error", err)
		}
	}()
	return nil
}
