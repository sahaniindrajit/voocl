package engine

import (
	"errors"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/cleanup"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/textrules"
)

// Messages for the floating bar (docs/SPEC.md §11).
const (
	msgCopied        = "Copied. Press " + pasteKeys + " to paste."
	msgCleanupFailed = "Cleanup failed, pasted the raw transcript."
	msgOtherMic      = "Your microphone is missing, used the default one."
	msgNoShortcuts   = "Shortcuts don't work. Quit Voocl and start it again."
	msgUnknown       = "That didn't work. Try again."
)

// errNewKeyRejected means that the provider rejected a key that the user just
// entered.
var errNewKeyRejected = errors.New("new key rejected")

// Message explains an error to the user: what happened and what to do.
func Message(err error) string {
	if errors.Is(err, errNewKeyRejected) {
		return "That key doesn't work. Check that you copied all of it."
	}
	if e, ok := errors.AsType[*provider.Error](err); ok {
		return providerMessage(e)
	}
	if e, ok := errors.AsType[*ShortcutError](err); ok {
		return e.message()
	}
	for _, m := range []struct {
		err  error
		text string
	}{
		{ErrModelMissing, "Download the local model in Settings first."},
		{ErrModelDownloading, "The local model is still downloading."},
		{audio.ErrNoMicrophone, "No microphone found."},
		{audio.ErrBusy, "Microphone is in use by another app."},
		{audio.ErrDenied, "Allow microphone access in your system settings."},
		{keystore.ErrUnavailable, "Couldn't open your system's keyring. Unlock it and try again."},
		{keystore.ErrInvalidKey, "That doesn't look like an API key."},
		{localmodel.ErrDiskFull, "Not enough disk space. The model needs about 700 MB."},
		{localmodel.ErrConnection, "The download was interrupted. Check your connection and try again."},
		{localmodel.ErrDamaged, "The download arrived damaged. Try again later."},
		{localmodel.ErrUnsupported, "Local transcription isn't available for this computer."},
		{textrules.ErrDuplicate, "That's already in the list."},
		{textrules.ErrEmpty, "Enter at least one letter or digit."},
		{textrules.ErrNoText, "Enter the text to insert."},
		{session.ErrNoEditor, "Editing by voice needs OpenAI or Claude mode."},
		{paste.ErrNoSelection, "Select some text first."},
		{paste.ErrSelectionTooLong, "Select less text, at most 20,000 characters."},
		{cleanup.ErrUnusable, "That edit didn't work. Your text is unchanged."},
		{hotkey.ErrUnsupported, "Shortcuts aren't available on this system yet."},
	} {
		if errors.Is(err, m.err) {
			return m.text
		}
	}
	return msgUnknown
}

func providerMessage(e *provider.Error) string {
	name := string(e.Provider)
	switch e.Kind {
	case provider.KindNoKey:
		return "Add your " + name + " key in Settings."
	case provider.KindKeyRejected:
		return "Your " + name + " key was rejected. Check it in Settings."
	case provider.KindRateLimited:
		return name + " rate limit or quota reached. Try again shortly."
	case provider.KindNetwork:
		return "Couldn't reach " + name + ". Check your connection."
	case provider.KindUnavailable:
		return name + " has a problem right now. Try again shortly."
	case provider.KindModel:
		return "Your " + name + " account can't use this model. Check it in Settings."
	default:
		return msgUnknown
	}
}
