package mute

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"strings"
	"time"
)

const commandTime = 2 * time.Second

// muteSpeakers uses the command line tools of the sound system. Every desktop
// has one of them: pactl comes with PulseAudio and works with PipeWire, wpctl
// comes with PipeWire.
func muteSpeakers() (restore func() error, err error) {
	for tool, mute := range map[string]muteFunc{"pactl": mutePulse, "wpctl": mutePipeWire} {
		if _, lookErr := exec.LookPath(tool); lookErr != nil {
			continue
		}
		if restore, err = mute(); err == nil {
			return restore, nil
		}
	}
	if err == nil {
		err = ErrUnsupported
	}
	return nil, err
}

func mutePulse() (restore func() error, err error) {
	speakers, err := run("pactl", "get-default-sink")
	if err != nil {
		return nil, err
	}
	state, err := run("pactl", "get-sink-mute", speakers)
	if err != nil || strings.Contains(state, "yes") {
		return nil, err
	}
	set := func(value string) error {
		_, err := run("pactl", "set-sink-mute", speakers, value)
		return err
	}
	return func() error { return set("0") }, set("1")
}

// nodeID is the number in the first line of wpctl inspect, such as
// "id 52, type PipeWire:Interface:Node".
var nodeID = regexp.MustCompile(`^id (\d+)`)

func mutePipeWire() (restore func() error, err error) {
	const defaultSink = "@DEFAULT_AUDIO_SINK@"
	info, err := run("wpctl", "inspect", defaultSink)
	if err != nil {
		return nil, err
	}
	match := nodeID.FindStringSubmatch(info)
	if match == nil {
		return nil, errors.New("wpctl doesn't name the speakers")
	}
	state, err := run("wpctl", "get-volume", match[1])
	if err != nil || strings.Contains(state, "MUTED") {
		return nil, err
	}
	set := func(value string) error {
		_, err := run("wpctl", "set-mute", match[1], value)
		return err
	}
	return func() error { return set("0") }, set("1")
}

func run(name string, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), commandTime)
	defer cancel()
	cmd := exec.CommandContext(ctx, name, args...) //nolint:gosec // only the commands above
	cmd.Env = append(os.Environ(), "LC_ALL=C")     // "yes" in English
	out, err := cmd.Output()
	if err != nil {
		return "", fmt.Errorf("%s %s: %w", name, args[0], err)
	}
	return strings.TrimSpace(string(out)), nil
}
