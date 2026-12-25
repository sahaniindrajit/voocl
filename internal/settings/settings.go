package settings

import (
	"cmp"
	"errors"
	"fmt"
	"slices"
)

// CurrentVersion is the settings file version written by this build.
const CurrentVersion = 3

// Mode selects the provider mode. Exactly one is active at a time.
type Mode string

// Provider modes.
const (
	ModeOpenAI Mode = "openai"
	ModeClaude Mode = "claude"
	ModeLocal  Mode = "local"
)

// Style selects how dictated text is cleaned up.
type Style string

// Cleanup styles.
const (
	StyleRaw    Style = "raw"
	StyleClean  Style = "clean"
	StyleFormal Style = "formal"
	// StyleEdit marks edits of selected text in the history. It can't be
	// chosen.
	StyleEdit Style = "edit"
)

// Theme selects the colors of the window.
type Theme string

// Themes.
const (
	// ThemeSystem follows the system's light or dark setting.
	ThemeSystem Theme = "system"
	ThemeLight  Theme = "light"
	ThemeDark   Theme = "dark"
)

func (t Theme) valid() bool {
	return t == ThemeSystem || t == ThemeLight || t == ThemeDark
}

// Models holds the model IDs used by each provider.
type Models struct {
	OpenAITranscribe string `json:"openaiTranscribe"`
	OpenAICleanup    string `json:"openaiCleanup"`
	AnthropicCleanup string `json:"anthropicCleanup"`
}

// Settings is the content of the settings file.
type Settings struct {
	Version              int        `json:"version"`
	Mode                 Mode       `json:"mode"`
	Style                Style      `json:"style"`
	AppStyles            []AppStyle `json:"appStyles"` // instead of Style in these apps
	Programming          bool       `json:"programming"`
	TranslateTo          string     `json:"translateTo"` // a Language code, or "" for no translation
	PressEnter           bool       `json:"pressEnter"`
	Models               Models     `json:"models"`
	Shortcuts            Shortcuts  `json:"shortcuts"`
	MicrophoneID         string     `json:"microphoneId"`
	Sounds               bool       `json:"sounds"`
	MuteMedia            bool       `json:"muteMedia"`
	LaunchAtStartup      bool       `json:"launchAtStartup"`
	AlwaysShowBar        bool       `json:"alwaysShowBar"`
	HistoryRetentionDays int        `json:"historyRetentionDays"`
	Telemetry            bool       `json:"telemetry"`
	OnboardingDone       bool       `json:"onboardingDone"`
	Theme                Theme      `json:"theme"`
}

// ErrInvalid is returned when settings contain a value outside the allowed set.
var ErrInvalid = errors.New("invalid settings")

// Default returns the default settings (docs/SPEC.md §10).
func Default() Settings {
	return Settings{
		Version:   CurrentVersion,
		Mode:      ModeLocal,
		Style:     StyleClean,
		AppStyles: []AppStyle{},
		Models: Models{
			OpenAITranscribe: "gpt-transcribe",
			OpenAICleanup:    "gpt-6-luna",
			AnthropicCleanup: "claude-haiku-5-5",
		},
		Shortcuts:            DefaultShortcuts(),
		Sounds:               true,
		LaunchAtStartup:      true,
		AlwaysShowBar:        false,
		HistoryRetentionDays: 30,
		Telemetry:            false,
		OnboardingDone:       false,
		Theme:                ThemeSystem,
	}
}

// WithDefaults returns m with defaults for empty model IDs.
func (m Models) WithDefaults() Models {
	d := Default().Models
	return Models{
		OpenAITranscribe: cmp.Or(m.OpenAITranscribe, d.OpenAITranscribe),
		OpenAICleanup:    cmp.Or(m.OpenAICleanup, d.OpenAICleanup),
		AnthropicCleanup: cmp.Or(m.AnthropicCleanup, d.AnthropicCleanup),
	}
}

// Validate reports whether s contains only allowed values.
func (s Settings) Validate() error {
	switch s.Mode {
	case ModeOpenAI, ModeClaude, ModeLocal:
	default:
		return fmt.Errorf("%w: unknown mode %q", ErrInvalid, s.Mode)
	}
	if !s.Style.valid() {
		return fmt.Errorf("%w: unknown style %q", ErrInvalid, s.Style)
	}
	for _, a := range s.AppStyles {
		if !a.valid() {
			return fmt.Errorf("%w: style %q for app %q", ErrInvalid, a.Style, a.App)
		}
	}
	if s.TranslateTo != "" && LanguageName(s.TranslateTo) == "" {
		return fmt.Errorf("%w: unknown language %q", ErrInvalid, s.TranslateTo)
	}
	if s.HistoryRetentionDays < 1 {
		return fmt.Errorf("%w: history retention must be at least 1 day, got %d", ErrInvalid, s.HistoryRetentionDays)
	}
	if !s.Theme.valid() {
		return fmt.Errorf("%w: unknown theme %q", ErrInvalid, s.Theme)
	}
	return nil
}

// normalize replaces invalid values with their defaults, so a hand-edited or
// damaged field never stops the app from starting.
func (s Settings) normalize() Settings {
	d := Default()
	switch s.Mode {
	case ModeOpenAI, ModeClaude, ModeLocal:
	default:
		s.Mode = d.Mode
	}
	if !s.Style.valid() {
		s.Style = d.Style
	}
	// Never nil, because the window gets this as a list.
	s.AppStyles = slices.DeleteFunc(append([]AppStyle{}, s.AppStyles...), func(a AppStyle) bool { return !a.valid() })
	if LanguageName(s.TranslateTo) == "" {
		s.TranslateTo = d.TranslateTo
	}
	if s.HistoryRetentionDays < 1 {
		s.HistoryRetentionDays = d.HistoryRetentionDays
	}
	if !s.Theme.valid() {
		s.Theme = d.Theme
	}
	s.Models = s.Models.WithDefaults()
	s.Version = CurrentVersion
	return s
}
