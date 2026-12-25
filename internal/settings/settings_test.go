package settings

import (
	"errors"
	"reflect"
	"strings"
	"testing"
)

func TestDefaultIsValid(t *testing.T) {
	if err := Default().Validate(); err != nil {
		t.Fatalf("Default().Validate() = %v, want nil", err)
	}
}

func TestDefaultMatchesSpec(t *testing.T) {
	d := Default()
	checks := []struct {
		name string
		got  any
		want any
	}{
		{"version", d.Version, 3},
		{"mode", d.Mode, ModeLocal},
		{"style", d.Style, StyleClean},
		{"openai transcribe", d.Models.OpenAITranscribe, "gpt-transcribe"},
		{"openai cleanup", d.Models.OpenAICleanup, "gpt-6-luna"},
		{"anthropic cleanup", d.Models.AnthropicCleanup, "claude-haiku-5-5"},
		{"push to talk", strings.Join(d.Shortcuts.PushToTalk, " "), "Ctrl+Alt"},
		{"hands-free", strings.Join(d.Shortcuts.HandsFree, " "), "Ctrl+Alt+Space"},
		{"paste last", strings.Join(d.Shortcuts.PasteLast, " "), "Alt+Shift+Z"},
		{"copy last", len(d.Shortcuts.CopyLast), 0},
		{"microphone", d.MicrophoneID, ""},
		{"sounds", d.Sounds, true},
		{"launch at startup", d.LaunchAtStartup, true},
		{"always show bar", d.AlwaysShowBar, false},
		{"history retention", d.HistoryRetentionDays, 30},
		{"telemetry", d.Telemetry, false},
		{"onboarding done", d.OnboardingDone, false},
		{"theme", d.Theme, ThemeSystem},
	}
	for _, c := range checks {
		t.Run(c.name, func(t *testing.T) {
			if c.got != c.want {
				t.Errorf("got %v, want %v", c.got, c.want)
			}
		})
	}
}

func TestValidate(t *testing.T) {
	tests := []struct {
		name    string
		modify  func(*Settings)
		wantErr bool
	}{
		{"defaults", func(*Settings) {}, false},
		{"openai mode", func(s *Settings) { s.Mode = ModeOpenAI }, false},
		{"claude mode", func(s *Settings) { s.Mode = ModeClaude }, false},
		{"raw style", func(s *Settings) { s.Style = StyleRaw }, false},
		{"formal style", func(s *Settings) { s.Style = StyleFormal }, false},
		{"retention of one day", func(s *Settings) { s.HistoryRetentionDays = 1 }, false},
		{"unknown mode", func(s *Settings) { s.Mode = "gemini" }, true},
		{"empty mode", func(s *Settings) { s.Mode = "" }, true},
		{"unknown style", func(s *Settings) { s.Style = "casual" }, true},
		{"style for an app", func(s *Settings) { s.AppStyles = []AppStyle{{"slack.exe", "Slack", StyleRaw}} }, false},
		{"unknown style for an app", func(s *Settings) { s.AppStyles = []AppStyle{{"slack.exe", "Slack", "casual"}} }, true},
		{"style for no app", func(s *Settings) { s.AppStyles = []AppStyle{{"", "Slack", StyleRaw}} }, true},
		{"translation", func(s *Settings) { s.TranslateTo = "es" }, false},
		{"unknown language", func(s *Settings) { s.TranslateTo = "xx" }, true},
		{"zero retention", func(s *Settings) { s.HistoryRetentionDays = 0 }, true},
		{"negative retention", func(s *Settings) { s.HistoryRetentionDays = -5 }, true},
		{"light theme", func(s *Settings) { s.Theme = ThemeLight }, false},
		{"dark theme", func(s *Settings) { s.Theme = ThemeDark }, false},
		{"unknown theme", func(s *Settings) { s.Theme = "sepia" }, true},
		{"empty theme", func(s *Settings) { s.Theme = "" }, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := Default()
			tt.modify(&s)
			err := s.Validate()
			if tt.wantErr != (err != nil) {
				t.Fatalf("Validate() = %v, wantErr %v", err, tt.wantErr)
			}
			if err != nil && !errors.Is(err, ErrInvalid) {
				t.Errorf("Validate() = %v, want it to wrap ErrInvalid", err)
			}
		})
	}
}

func TestNormalize(t *testing.T) {
	tests := []struct {
		name   string
		modify func(*Settings)
		want   func(*Settings)
	}{
		{"valid values are kept", func(s *Settings) { s.Mode = ModeClaude; s.Style = StyleFormal }, func(s *Settings) { s.Mode = ModeClaude; s.Style = StyleFormal }},
		{"unknown mode becomes local", func(s *Settings) { s.Mode = "gemini" }, func(*Settings) {}},
		{"unknown style becomes clean", func(s *Settings) { s.Style = "casual" }, func(*Settings) {}},
		{"styles for apps", func(s *Settings) {
			s.AppStyles = []AppStyle{{"a.exe", "A", "casual"}, {"b.exe", "B", StyleRaw}, {"", "C", StyleRaw}}
		}, func(s *Settings) { s.AppStyles = []AppStyle{{"b.exe", "B", StyleRaw}} }},
		{"no list of apps", func(s *Settings) { s.AppStyles = nil }, func(*Settings) {}},
		{"unknown language is dropped", func(s *Settings) { s.TranslateTo = "xx" }, func(*Settings) {}},
		{"known language is kept", func(s *Settings) { s.TranslateTo = "hi" }, func(s *Settings) { s.TranslateTo = "hi" }},
		{"bad retention becomes 30", func(s *Settings) { s.HistoryRetentionDays = 0 }, func(*Settings) {}},
		{"version becomes current", func(s *Settings) { s.Version = 7 }, func(*Settings) {}},
		{"unknown theme follows the system", func(s *Settings) { s.Theme = "sepia" }, func(*Settings) {}},
		{"known theme is kept", func(s *Settings) { s.Theme = ThemeDark }, func(s *Settings) { s.Theme = ThemeDark }},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			in := Default()
			tt.modify(&in)
			want := Default()
			tt.want(&want)
			if got := in.normalize(); !reflect.DeepEqual(got, want) {
				t.Errorf("normalize() = %+v, want %+v", got, want)
			}
		})
	}
}
