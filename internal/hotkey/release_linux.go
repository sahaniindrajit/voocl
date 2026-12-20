package hotkey

import (
	"context"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

// releaseGuess finds releases that the desktop doesn't report. GNOME reports
// none if a modifier is released before the other key. It repeats presses
// while the keys are held, though, so the end of the repeats is the release.
type releaseGuess struct {
	repeats   Repeats
	timer     *time.Timer
	deadlines map[string]time.Time
}

// slack is how late a repeat may come when the computer is busy.
const slack = 150 * time.Millisecond

func newReleaseGuess(r Repeats) *releaseGuess {
	t := time.NewTimer(time.Hour)
	t.Stop()
	return &releaseGuess{repeats: r, timer: t, deadlines: map[string]time.Time{}}
}

// saw takes note of a press or release. held is whether the shortcut was held
// before.
func (g *releaseGuess) saw(id string, pressed, held bool) {
	switch {
	case !pressed:
		delete(g.deadlines, id)
	case g.repeats.Interval == 0:
	case held:
		g.deadlines[id] = time.Now().Add(g.repeats.Interval + slack)
	default:
		g.deadlines[id] = time.Now().Add(g.repeats.Delay + slack)
	}
	g.arm()
}

// released returns the shortcuts that weren't repeated in time.
func (g *releaseGuess) released() []string {
	var ids []string
	for id, deadline := range g.deadlines {
		if !time.Now().Before(deadline) {
			ids = append(ids, id)
			delete(g.deadlines, id)
		}
	}
	g.arm()
	return ids
}

func (g *releaseGuess) arm() {
	g.timer.Stop()
	var next time.Time
	for _, d := range g.deadlines {
		if next.IsZero() || d.Before(next) {
			next = d
		}
	}
	if !next.IsZero() {
		g.timer.Reset(time.Until(next))
	}
}

// gnomeRepeats reads how GNOME repeats keys, which is how it repeats shortcuts.
// Elsewhere it returns zero.
func gnomeRepeats(ctx context.Context) Repeats {
	if !strings.Contains(os.Getenv("XDG_CURRENT_DESKTOP"), "GNOME") {
		return Repeats{}
	}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	read := func(key string) string {
		out, err := exec.CommandContext(ctx, "gsettings", "get", "org.gnome.desktop.peripherals.keyboard", key).Output() //nolint:gosec // key is one of three constants
		if err != nil {
			return ""
		}
		fields := strings.Fields(string(out)) // such as "uint32 500"
		if len(fields) == 0 {
			return ""
		}
		return fields[len(fields)-1]
	}
	if read("repeat") != "true" {
		return Repeats{}
	}
	delay, err := strconv.Atoi(read("delay"))
	interval, err2 := strconv.Atoi(read("repeat-interval"))
	if err != nil || err2 != nil || delay <= 0 || interval <= 0 {
		return Repeats{}
	}
	return Repeats{time.Duration(delay) * time.Millisecond, time.Duration(interval) * time.Millisecond}
}
