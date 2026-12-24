package services

import (
	"context"
	"errors"

	"github.com/sahaniindrajit/voocl/internal/engine"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// Settings reads and changes the settings and API keys.
type Settings struct{ Base }

// SettingsState is everything the Settings page shows.
type SettingsState struct {
	Settings        settings.Settings `json:"settings"`
	HasOpenAIKey    bool              `json:"hasOpenaiKey"`
	HasAnthropicKey bool              `json:"hasAnthropicKey"`
	// KeyringError says why the keys can't be read, or is empty.
	KeyringError string `json:"keyringError"`
	// DefaultModels are the models used when a field of Settings.Models is
	// left empty, shown as placeholders.
	DefaultModels settings.Models `json:"defaultModels"`
	// Desktop is null where Voocl doesn't have to ask the user's desktop.
	Desktop *DesktopAccess `json:"desktop"`
	// Accessibility is empty except on macOS, where it lets Voocl watch the
	// keyboard and press keys.
	Accessibility paste.Permission `json:"accessibility"`
}

// DesktopAccess is what the user's desktop lets Voocl do.
type DesktopAccess struct {
	Status hotkey.DesktopStatus `json:"status"`
	// Shortcuts are the shortcuts by action, such as "pushToTalk".
	Shortcuts map[hotkey.Action]string `json:"shortcuts"`
	// Configurable is true if ConfigureShortcuts works.
	Configurable bool             `json:"configurable"`
	Pasting      paste.Permission `json:"pasting"`
}

// Get returns the current settings, and which keys are saved. Keys themselves
// never leave the app's core. Everything else works without a keyring, so a
// problem with it is part of the state and not an error.
func (s *Settings) Get() SettingsState {
	openAI, err := s.engine.HasKey(keystore.OpenAI)
	anthropic, err2 := s.engine.HasKey(keystore.Anthropic)
	state := SettingsState{
		Settings: s.engine.Settings(), HasOpenAIKey: openAI, HasAnthropicKey: anthropic,
		DefaultModels: settings.Default().Models, Accessibility: s.engine.Accessibility(),
	}
	if err := errors.Join(err, err2); err != nil {
		state.KeyringError = engine.Message(err)
	}
	if d := s.engine.DesktopAccess(); d != nil {
		state.Desktop = &DesktopAccess{d.Shortcuts.Status, d.Shortcuts.Shortcuts, d.Shortcuts.Configurable, d.Pasting}
	}
	return state
}

// AskDesktop makes the desktop ask the user what Voocl may do, and returns when
// they have answered.
func (s *Settings) AskDesktop(ctx context.Context) error {
	return s.message(s.engine.AskDesktop(ctx))
}

// AskAccessibility makes macOS ask for Accessibility, and returns when the user
// has switched it on, or after a while.
func (s *Settings) AskAccessibility(ctx context.Context) error {
	return s.message(s.engine.AskAccessibility(ctx))
}

// ConfigureShortcuts opens the desktop's settings for Voocl's shortcuts.
func (s *Settings) ConfigureShortcuts(ctx context.Context) error {
	return s.message(s.engine.ConfigureShortcuts(ctx))
}

// Update saves changed settings.
func (s *Settings) Update(ctx context.Context, changed settings.Settings) error {
	return s.message(s.engine.UpdateSettings(ctx, func(st *settings.Settings) { *st = changed }))
}

// Languages lists the languages that text can be translated into.
func (s *Settings) Languages() []settings.Language { return settings.Languages() }

// OpenApp is a running app to choose a style for.
type OpenApp struct {
	// App is the program, such as "slack.exe".
	App  string `json:"app"`
	Name string `json:"name"`
}

// OpenApps lists the apps with a window, the one used last first.
func (s *Settings) OpenApps() []OpenApp {
	apps := []OpenApp{}
	for _, a := range s.engine.OpenApps() {
		apps = append(apps, OpenApp{a.ID, a.Name})
	}
	return apps
}

// UseShortcutPreset replaces all shortcuts. preset is "voocl" or "wispr".
func (s *Settings) UseShortcutPreset(ctx context.Context, preset string) error {
	shortcuts := settings.DefaultShortcuts()
	if preset == "wispr" {
		shortcuts = settings.WisprShortcuts()
	}
	return s.message(s.engine.UpdateSettings(ctx, func(st *settings.Settings) { st.Shortcuts = shortcuts }))
}

// SaveKey checks an API key and saves it if the provider accepts it. provider
// is "openai" or "anthropic".
func (s *Settings) SaveKey(ctx context.Context, provider keystore.Account, key string) error {
	return s.message(s.engine.SaveKey(ctx, provider, key))
}

// DeleteKey removes a saved API key.
func (s *Settings) DeleteKey(provider keystore.Account) error {
	return s.message(s.engine.DeleteKey(provider))
}

// CapturedShortcut is a shortcut the user pressed.
type CapturedShortcut struct {
	// Shortcut is empty if the user pressed Esc.
	Shortcut string `json:"shortcut"`
	// UsedFor says what else uses it, if anything.
	UsedFor string `json:"usedFor"`
}

// CaptureShortcut waits for the user to press a shortcut. Cancel the call to
// stop waiting.
func (s *Settings) CaptureShortcut(ctx context.Context) (CapturedShortcut, error) {
	shortcut, usedFor, err := s.engine.CaptureShortcut(ctx)
	if errors.Is(err, hotkey.ErrCaptureCanceled) {
		return CapturedShortcut{}, nil
	}
	return CapturedShortcut{shortcut, usedFor}, s.message(err)
}

// Microphone is a connected microphone.
type Microphone struct {
	ID      string `json:"id"`
	Name    string `json:"name"`
	Default bool   `json:"default"`
}

// Microphones lists the connected microphones.
func (s *Settings) Microphones() ([]Microphone, error) {
	devices, err := s.engine.Microphones()
	list := make([]Microphone, 0, len(devices))
	for _, d := range devices {
		list = append(list, Microphone{d.ID, d.Name, d.Default})
	}
	return list, s.message(err)
}

// StartMicrophoneTest starts listening to a microphone to show its level.
func (s *Settings) StartMicrophoneTest(ctx context.Context, id string) error {
	return s.message(s.engine.StartMicrophoneTest(ctx, id))
}

// MicrophoneLevel returns the level of the tested microphone from 0 to 1.
func (s *Settings) MicrophoneLevel() float32 { return s.engine.MicrophoneLevel() }

// StopMicrophoneTest stops listening.
func (s *Settings) StopMicrophoneTest() { s.engine.StopMicrophoneTest() }
