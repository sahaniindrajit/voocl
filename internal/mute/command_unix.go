//go:build linux || darwin

package mute

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"time"
)

const commandTime = 2 * time.Second

// run starts a command line tool of the sound system and returns its output.
func run(name string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), commandTime)
	defer cancel()
	cmd := exec.CommandContext(ctx, name, args...) //nolint:gosec // only the commands of this package
	cmd.Env = append(os.Environ(), "LC_ALL=C")     // "yes" in English
	out, err := cmd.Output()
	if err != nil {
		return "", fmt.Errorf("%s %s: %w", name, args[0], err)
	}
	return strings.TrimSpace(string(out)), nil
}
