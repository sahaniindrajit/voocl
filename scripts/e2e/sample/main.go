// Command sample fills Voocl's config folder with a made-up user's settings,
// history, words and snippets, for the screenshots:
//
//	go run ./scripts/e2e/sample <folder> <theme> [setup]
//
// With setup, the first-run setup hasn't been done yet.
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/database"
	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/textrules"
	"github.com/sahaniindrajit/voocl/internal/usage"
)

// activeDays is how long the made-up user has had Voocl.
const activeDays = 230

type dictation struct {
	ago             time.Duration
	app, raw, final string
}

func recent() []dictation {
	const day = 24 * time.Hour
	return []dictation{
		{
			6 * time.Minute, "Slack", "um can we move the launch to Tuesday no wait Thursday I'll tell the team",
			"Can we move the launch to Thursday? I'll tell the team.",
		},
		{
			21 * time.Minute, "Cursor", "uh refactor the session state machine so that cancel always wins over a late transcription result and add a table-driven test for it",
			"Refactor the session state machine so that cancel always wins over a late transcription result, and add a table-driven test for it.",
		},
		{
			58 * time.Minute, "Gmail", "hi Priya thanks for the quick turnaround I looked at the um proposal and the numbers work for us can you send the final version by Friday",
			"Hi Priya,\n\nThanks for the quick turnaround. I looked at the proposal and the numbers work for us. Can you send the final version by Friday?",
		},
		{
			day + 2*time.Hour, "Google Chrome", "what is the difference between a low-level keyboard hook and RegisterHotKey on Windows",
			"What is the difference between a low-level keyboard hook and RegisterHotKey on Windows?",
		},
		{day + 3*time.Hour, "Notion", "um yeah that works ship it", "Yeah, that works. Ship it."},
		{
			2*day + time.Hour, "Outlook", "uh please find the notes from today's call attached",
			"Please find the notes from today's call attached.",
		},
		{
			2*day + 4*time.Hour, "Visual Studio Code", "add a comment that says the model is loaded on first use",
			"Add a comment that says the model is loaded on first use.",
		},
		{3*day + time.Hour, "Fieldnotes", "um running ten minutes late", "Running ten minutes late."},
	}
}

func main() {
	if len(os.Args) < 3 {
		fmt.Fprintln(os.Stderr, "usage: sample <folder> <theme> [setup]")
		os.Exit(2)
	}
	if err := fill(context.Background(), os.Args[1], settings.Theme(os.Args[2]), len(os.Args) > 3); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func fill(ctx context.Context, dir string, theme settings.Theme, setup bool) (err error) {
	store, err := settings.New(settings.Options{Path: filepath.Join(dir, "settings.json")})
	if err != nil {
		return err
	}
	st := settings.Default()
	st.Theme, st.OnboardingDone = theme, !setup
	st.Sounds, st.LaunchAtStartup, st.Telemetry = false, false, false
	st.AppStyles = []settings.AppStyle{
		{App: "code", Name: "Visual Studio Code", Style: settings.StyleRaw},
		{App: "outlook", Name: "Outlook", Style: settings.StyleFormal},
	}
	if err := store.Save(ctx, st); err != nil || setup {
		return err
	}
	db, err := database.Open(ctx, filepath.Join(dir, "voocl.db"))
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, db.Close()) }()

	now := time.Now()
	for ago := activeDays; ago > 3; ago-- {
		at := now.AddDate(0, 0, -ago)
		if at.Weekday() == time.Sunday || ago%11 == 0 {
			continue
		}
		words := 300 + ago*37%900
		t := usage.Totals{Dictations: words / 25, Words: words, Audio: time.Duration(words) * time.Minute / 135}
		if err := usage.Add(ctx, db, at, t); err != nil {
			return err
		}
	}
	dictations := recent()
	for i := len(dictations) - 1; i >= 0; i-- {
		d := dictations[i]
		words := len(strings.Fields(d.raw))
		if _, err := history.NewStore(db, clock.NewFake(now.Add(-d.ago))).Add(ctx, history.Entry{
			Final: d.final, Raw: d.raw, Mode: st.Mode, Style: st.Style, TranscribeModel: "parakeet", AppName: d.app,
			Audio: time.Duration(words) * time.Minute / 135, Latency: 900 * time.Millisecond,
		}); err != nil {
			return err
		}
	}
	return vocabulary(ctx, textrules.NewStore(db))
}

func vocabulary(ctx context.Context, store *textrules.Store) error {
	for _, w := range []textrules.Word{
		{Word: "Voocl", SoundsLike: "vocal"}, {Word: "Kubernetes", SoundsLike: "cooper netties"},
		{Word: "Priya", SoundsLike: "pria"}, {Word: "PostgreSQL"},
	} {
		if _, err := store.SaveWord(ctx, w); err != nil {
			return err
		}
	}
	for _, s := range []textrules.Snippet{
		{Trigger: "my calendar link", Replacement: "You can pick a time that suits you here: https://example.com/calendar"},
		{Trigger: "sign off", Replacement: "Thanks a lot, and talk soon.\nSam"},
	} {
		if _, err := store.SaveSnippet(ctx, s); err != nil {
			return err
		}
	}
	return nil
}
