package engine

import (
	"slices"
	"strings"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// cleanupRequest does a dictation in OpenAI mode with changed settings and
// returns what the cleanup model got.
func cleanupRequest(t *testing.T, change func(*settings.Settings)) string {
	t.Helper()
	h := start(t, useMode(settings.ModeOpenAI))
	if err := h.UpdateSettings(t.Context(), change); err != nil {
		t.Fatal(err)
	}
	h.dictate()
	for _, r := range h.server.requests {
		if strings.HasPrefix(r, "/v1/chat/completions") {
			return r
		}
	}
	t.Fatalf("no cleanup request in %q", h.server.requests)
	return ""
}

func TestCleanupSettings(t *testing.T) {
	tests := []struct {
		name   string
		change func(*settings.Settings)
		says   string
	}{
		{"programming", func(s *settings.Settings) { s.Programming = true }, "camel case"},
		{"translation", func(s *settings.Settings) { s.TranslateTo = "es" }, "into Spanish"},
	}
	normal := cleanupRequest(t, func(*settings.Settings) {})
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if strings.Contains(normal, tt.says) {
				t.Errorf("the prompt says %q although it's off", tt.says)
			}
			if got := cleanupRequest(t, tt.change); !strings.Contains(got, tt.says) {
				t.Errorf("the prompt doesn't say %q", tt.says)
			}
		})
	}
}

func TestStylePerApp(t *testing.T) {
	h := start(t, func(h *harness) {
		useMode(settings.ModeOpenAI)(h)
		h.sys.app = activeapp.App{ID: "slack.exe", Name: "Slack"}
	})
	styles := []settings.AppStyle{{App: "slack.exe", Name: "Slack", Style: settings.StyleRaw}}
	if err := h.UpdateSettings(t.Context(), func(s *settings.Settings) { s.AppStyles = styles }); err != nil {
		t.Fatal(err)
	}
	h.dictate()
	h.sys.with(func() { h.sys.app = activeapp.App{ID: "word.exe", Name: "Word"} })
	h.dictate()
	entries, err := h.History(t.Context(), history.Query{Limit: 10})
	if err != nil || len(entries) != 2 {
		t.Fatalf("history = %+v, %v", entries, err)
	}
	if e := entries[1]; e.Style != settings.StyleRaw || e.AppName != "Slack" {
		t.Errorf("in Slack: style %q, app %q", e.Style, e.AppName)
	}
	if e := entries[0]; e.Style != settings.StyleClean || e.AppName != "Word" {
		t.Errorf("in Word: style %q, app %q", e.Style, e.AppName)
	}
}

func TestPressEnterSetting(t *testing.T) {
	h := start(t, func(h *harness) { h.sys.spoken = "Sounds good. Press enter." })
	h.dictate()
	if err := h.UpdateSettings(t.Context(), func(s *settings.Settings) { s.PressEnter = true }); err != nil {
		t.Fatal(err)
	}
	h.dictate()
	if want := []string{"Sounds good. Press enter.", "Sounds good."}; !slices.Equal(h.sys.pasted, want) || h.sys.enters != 1 {
		t.Errorf("pasted %q and pressed Enter %d times, want %q and once", h.sys.pasted, h.sys.enters, want)
	}
}

func TestMuteMediaSetting(t *testing.T) {
	h := start(t, nil)
	h.dictate()
	if want := []string{"tone 0", "restore", "tone 1"}; !slices.Equal(h.sys.sounds, want) {
		t.Errorf("switched off: %q, want %q", h.sys.sounds, want)
	}
	h.sys.sounds = nil
	if err := h.UpdateSettings(t.Context(), func(s *settings.Settings) { s.MuteMedia = true }); err != nil {
		t.Fatal(err)
	}
	h.dictate()
	if want := []string{"tone 0", "mute", "restore", "tone 1"}; !slices.Equal(h.sys.sounds, want) {
		t.Errorf("switched on: %q, want %q", h.sys.sounds, want)
	}
}
