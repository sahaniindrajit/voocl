package mute

import "strconv"

// muteSpeakers asks AppleScript, which mutes the speakers the way the volume
// keys do.
func muteSpeakers() (restore func() error, err error) {
	state, err := run("osascript", "-e", "output muted of (get volume settings)")
	switch {
	case err != nil:
		return nil, err
	case state == "true":
		return nil, nil // nothing to restore
	case state != "false":
		return nil, ErrUnsupported // "missing value": these speakers can't be muted
	}
	set := func(muted bool) error {
		_, err := run("osascript", "-e", "set volume output muted "+strconv.FormatBool(muted))
		return err
	}
	return func() error { return set(false) }, set(true)
}
