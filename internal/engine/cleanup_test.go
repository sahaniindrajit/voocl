package engine

import (
	"slices"
	"strings"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/overlay"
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

func TestLocalModeStyles(t *testing.T) {
	tests := []struct {
		style     settings.Style
		want      string
		wantStyle settings.Style
	}{
		{settings.StyleRaw, "um hello there", settings.StyleRaw},
		{settings.StyleClean, "Hello there", settings.StyleClean},
		{settings.StyleFormal, "Hello there", settings.StyleClean},
	}
	for _, tt := range tests {
		t.Run(string(tt.style), func(t *testing.T) {
			h := start(t, func(h *harness) {
				if err := h.UpdateSettings(t.Context(), func(s *settings.Settings) { s.Style = tt.style }); err != nil {
					t.Fatal(err)
				}
			})
			h.dictate()
			entries, err := h.History(t.Context(), history.Query{Limit: 1})
			if err != nil || len(entries) != 1 {
				t.Fatalf("history = %+v, %v", entries, err)
			}
			if e := entries[0]; e.Final != tt.want || e.Raw != "um hello there" || e.Style != tt.wantStyle {
				t.Errorf("entry = %q from %q in style %q, want %q in style %q", e.Final, e.Raw, e.Style, tt.want, tt.wantStyle)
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

func TestEditSelection(t *testing.T) {
	edit := func(h *harness) overlay.View {
		h.onHotkey(hotkey.EventEditDown)
		h.onHotkey(hotkey.EventLock) // fakes have no time to hold a key
		h.onHotkey(hotkey.EventHandsFree)
		return h.waitIdle()
	}
	for _, mode := range []settings.Mode{settings.ModeOpenAI, settings.ModeClaude} {
		h := start(t, useMode(mode))
		if v := edit(h); v.Message != "Select some text first." || !v.CanRetry {
			t.Errorf("%s without a selection: %+v", mode, v)
		}
		h.sys.with(func() { h.sys.selected = "The old text." })
		if v := edit(h); v.Phase != overlay.Done {
			t.Errorf("%s: %+v, want done", mode, v)
		}
		request := h.server.requests[len(h.server.requests)-1]
		if !strings.Contains(request, "The old text.") || !strings.Contains(request, "You edit text") {
			t.Errorf("%s: the model got %s", mode, request)
		}
		entries, err := h.History(t.Context(), history.Query{Limit: 1})
		if err != nil || len(entries) != 1 || entries[0].Style != settings.StyleEdit {
			t.Errorf("%s: history = %+v, %v", mode, entries, err)
		}
	}
	local := start(t, nil)
	local.onHotkey(hotkey.EventEditDown)
	if v := local.waitIdle(); v.Message != "Editing by voice needs OpenAI or Claude mode." {
		t.Errorf("local mode: %+v", v)
	}
}
