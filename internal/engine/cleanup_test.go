package engine

import (
	"strings"
	"testing"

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
