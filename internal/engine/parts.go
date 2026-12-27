package engine

import (
	"context"
	"fmt"
	"log/slog"
	"os/exec"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/mute"
	"github.com/sahaniindrajit/voocl/internal/overlay"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/provider/parakeet"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/sound"
)

// The parts that touch the system are used through interfaces, so tests can
// replace them.
type (
	recorder interface {
		session.Recorder
		Devices() ([]audio.Device, error)
		Level() float32
		Close()
	}
	paster interface {
		session.Paster
		FocusLastApp(ctx context.Context) bool
		Permission() paste.Permission
		AskPermission(ctx context.Context) error
		CheckPermission(ctx context.Context) error
		Close(ctx context.Context)
	}
	hotkeys interface {
		Run(ctx context.Context) error
		SetBindings(b hotkey.Bindings)
		SetSessionActive(active bool)
		Capture(ctx context.Context, held func(hotkey.Modifiers)) (hotkey.Shortcut, error)
		Desktop() *hotkey.Desktop
		AskDesktop(ctx context.Context) error
		Configure(ctx context.Context) error
	}
	bar interface {
		Run(ctx context.Context) error
		Show(v overlay.View)
		SetAlwaysShow(on bool)
	}
	keys interface {
		Get(a keystore.Account) (string, error)
		Set(a keystore.Account, key string) error
		Delete(a keystore.Account) error
	}
	speech interface {
		session.Transcriber
		session.Drafter
		Unload(ctx context.Context) error
		Close()
	}
	speakers interface {
		Run(ctx context.Context)
		Mute()
		Restore(then func())
	}
	modelFiles interface {
		Status() localmodel.Status
		Ready() bool
		Download(ctx context.Context) error
		Remove() error
	}
)

// parts are the system-facing parts of an Engine.
type parts struct {
	recorder recorder
	paster   paster
	hotkeys  hotkeys
	bar      bar
	keys     keys
	speech   speech
	model    modelFiles
	play     func(sound.Tone)
	speakers speakers
	// currentApp returns the app the user works in, or an empty App.
	currentApp func() activeapp.App
	openApps   func() []activeapp.App
	// appsVisible reports whether the two above can work here.
	appsVisible func() bool
	// iconOf returns an app's icon as a PNG or SVG file.
	iconOf func(activeapp.App) ([]byte, error)
	// newTest returns a recorder for testing the microphone with this ID. It's
	// separate, so dictation works at the same time.
	newTest func(deviceID string) (recorder, error)
}

// systemParts creates the real parts. They call back into e, but not before
// Run. If one fails, the ones before it are returned with the error, to be
// closed.
func systemParts(ctx context.Context, e *Engine, modelDir string, c clock.Clock, log *slog.Logger) (parts, error) {
	p := parts{keys: keystore.New(keystore.Service), play: sound.NewPlayer().Play, speakers: mute.New(log)}
	p.currentApp = func() activeapp.App { app, _ := activeapp.Current(); return app }
	p.openApps, p.appsVisible, p.iconOf = activeapp.Open, activeapp.Visible, activeapp.Icon
	p.newTest = func(id string) (recorder, error) {
		r, err := audio.NewRecorder(audio.RecorderOptions{DeviceID: func() string { return id }, Logger: log})
		if err != nil {
			return nil, err
		}
		return r, nil
	}
	model, err := localmodel.New(localmodel.Options{Dir: modelDir, OnChange: e.onModelChange, Logger: log})
	if err != nil {
		return p, err
	}
	p.model = model
	microphone, err := audio.NewRecorder(audio.RecorderOptions{
		DeviceID:   func() string { return e.Settings().MicrophoneID },
		OnFallback: e.onMicrophoneFallback, Logger: log,
	})
	if err != nil {
		return p, fmt.Errorf("set up microphone: %w", err)
	}
	p.recorder = microphone
	transcriber, err := parakeet.New(parakeet.Options{
		Command: func() (*exec.Cmd, error) { return parakeet.WorkerCommand(model.RuntimeDir(), model.ModelDir()) },
		Clock:   c, Recorded: microphone.Recorded, Logger: log,
	})
	if err != nil {
		return p, err
	}
	p.speech = transcriber
	listener, err := hotkey.New(hotkey.Options{OnEvent: e.onHotkey, AskLater: !e.Settings().OnboardingDone, Logger: log})
	if err != nil {
		return p, err
	}
	p.hotkeys = listener
	clipboard, err := paste.New(ctx, paste.Options{Clock: c, Dir: e.opts.ConfigDir, KeysHeld: listener.Held, Logger: log})
	if err != nil {
		return p, err
	}
	p.paster = clipboard
	floating, err := overlay.New(overlay.Options{Level: microphone.Level, OnAction: e.onBarAction, Logger: log})
	if err != nil {
		return p, err
	}
	p.bar = floating
	return p, nil
}
