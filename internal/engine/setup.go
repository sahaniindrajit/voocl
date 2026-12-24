package engine

import (
	"context"
	"errors"
	"fmt"

	"github.com/sahaniindrajit/voocl/internal/cleanup"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/provider/anthropic"
	"github.com/sahaniindrajit/voocl/internal/provider/openai"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// Errors for a local model that can't be used yet.
var (
	ErrModelMissing     = errors.New("local model isn't downloaded")
	ErrModelDownloading = errors.New("local model is still downloading")
)

// setup puts together what the next dictation works with. This is the only
// place that knows which mode uses which provider.
func (e *Engine) setup(context.Context) (session.Setup, error) {
	st := e.Settings()
	r := e.compiled.Load()
	app := e.parts.currentApp()
	e.app.Store(&app)
	s := session.Setup{
		App: app.Name, Mode: st.Mode, Style: st.StyleFor(app.ID), Programming: st.Programming, TranslateTo: settings.LanguageName(st.TranslateTo),
		PressEnter: st.PressEnter, Dictionary: r.dictionary, Rewrite: r.rules.Apply,
	}
	switch st.Mode {
	case settings.ModeOpenAI:
		key, err := e.key(keystore.OpenAI)
		if err != nil {
			return s, err
		}
		client, err := e.openAI(key, st.Models)
		if err != nil {
			return s, err
		}
		cleaner := cleanup.New(client)
		s.Transcriber, s.Cleaner, s.Editor = client, cleaner, cleaner
	case settings.ModeClaude:
		key, err := e.key(keystore.Anthropic)
		if err != nil {
			return s, err
		}
		if err := e.localReady(); err != nil {
			return s, err
		}
		client, err := e.anthropic(key, st.Models)
		if err != nil {
			return s, err
		}
		cleaner := cleanup.New(client)
		s.Transcriber, s.Cleaner, s.Editor = e.parts.speech, cleaner, cleaner
	default:
		if err := e.localReady(); err != nil {
			return s, err
		}
		// There's no local cleanup model: Clean and Formal remove fillers and
		// stutters by rule, which is the same for both.
		s.Transcriber = e.parts.speech
		if s.Style != settings.StyleRaw {
			s.Style, s.Cleaner = settings.StyleClean, cleanup.Rules{}
		}
	}
	return s, nil
}

func (e *Engine) localReady() error {
	switch e.parts.model.Status().State {
	case localmodel.StateReady:
		return nil
	case localmodel.StateDownloading:
		return ErrModelDownloading
	default:
		return ErrModelMissing
	}
}

// key returns a saved key, or a provider error if there's none.
func (e *Engine) key(a keystore.Account) (string, error) {
	key, err := e.readKey(a)
	if err != nil {
		return "", err
	}
	if key == "" {
		return "", &provider.Error{Provider: providerOf(a), Kind: provider.KindNoKey}
	}
	return key, nil
}

func providerOf(a keystore.Account) provider.Name {
	if a == keystore.Anthropic {
		return provider.Anthropic
	}
	return provider.OpenAI
}

func (e *Engine) openAI(key string, m settings.Models) (*openai.Client, error) {
	return openai.New(openai.Options{
		APIKey: key, TranscribeModel: m.OpenAITranscribe, CleanupModel: m.OpenAICleanup, HTTP: e.http, BaseURL: e.opts.OpenAIURL,
	})
}

func (e *Engine) anthropic(key string, m settings.Models) (*anthropic.Client, error) {
	return anthropic.New(anthropic.Options{APIKey: key, Model: m.AnthropicCleanup, HTTP: e.http, BaseURL: e.opts.AnthropicURL})
}

func (e *Engine) readKey(a keystore.Account) (string, error) {
	key, err := e.parts.keys.Get(a)
	e.noteKeyring(err)
	return key, err
}

// noteKeyring remembers whether the keyring could be opened, from the result
// of using it, and tells the window when that changes.
func (e *Engine) noteKeyring(err error) {
	var failure *error
	switch {
	case errors.Is(err, keystore.ErrUnavailable):
		failure = &err
	case err != nil:
		return // says nothing about the keyring
	}
	before := e.keyringErr.Swap(failure)
	if (before == nil) == (failure == nil) {
		return
	}
	if failure != nil {
		e.log.Warn("can't open the keyring", "err", err)
	}
	e.emit(Event{Kind: EventSettings})
}

// HasKey reports whether a key is saved. If the keyring couldn't be opened the
// last time, it returns that error instead of trying again: on Linux every try
// asks the user to unlock it. Dictating, SaveKey and DeleteKey do try.
func (e *Engine) HasKey(a keystore.Account) (bool, error) {
	if err := e.keyringErr.Load(); err != nil {
		return false, *err
	}
	key, err := e.readKey(a)
	return err == nil && key != "", err
}

// SaveKey checks a key with its provider and saves it if it works.
func (e *Engine) SaveKey(ctx context.Context, a keystore.Account, key string) error {
	var checker interface {
		CheckKey(ctx context.Context) error
	}
	var err error
	m := e.Settings().Models
	if a == keystore.Anthropic {
		checker, err = e.anthropic(key, m)
	} else {
		checker, err = e.openAI(key, m)
	}
	if err != nil {
		return err
	}
	if err := checker.CheckKey(ctx); err != nil {
		if e, ok := errors.AsType[*provider.Error](err); ok && e.Kind == provider.KindKeyRejected {
			return fmt.Errorf("%w: %w", errNewKeyRejected, err)
		}
		return fmt.Errorf("check key: %w", err)
	}
	err = e.parts.keys.Set(a, key)
	e.noteKeyring(err)
	if err != nil {
		return err
	}
	e.log.Info("API key saved", "provider", a)
	e.emit(Event{Kind: EventSettings})
	return nil
}

// DeleteKey removes a saved key.
func (e *Engine) DeleteKey(a keystore.Account) error {
	err := e.parts.keys.Delete(a)
	e.noteKeyring(err)
	if err != nil {
		return err
	}
	e.emit(Event{Kind: EventSettings})
	return nil
}
