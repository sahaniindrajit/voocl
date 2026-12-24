package session

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/cleanup"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// Timing rules from docs/SPEC.md §2 and §3.
const (
	// MinRecording is the shortest recording that is sent for transcription.
	// Shorter push-to-talk presses and recordings are discarded silently.
	MinRecording = 500 * time.Millisecond
	// HandsFreeCap is the longest a hands-free recording can run before it
	// stops automatically.
	HandsFreeCap = 5 * time.Minute
	// PushToTalkCap stops a push-to-talk recording whose key got stuck. The
	// audio still fits OpenAI's 25 MB upload limit.
	PushToTalkCap = 10 * time.Minute
)

// State is where the session is in the dictation lifecycle.
type State string

// Session states.
const (
	StateIdle         State = "idle"
	StateRecording    State = "recording"
	StateTranscribing State = "transcribing"
	StateCleaning     State = "cleaning"
	StatePasting      State = "pasting"
)

// Input is something the user did: a hotkey or a floating bar button.
type Input string

// Inputs the session understands. Inputs that don't apply to the current
// state are ignored.
const (
	// InputPushToTalkDown starts a push-to-talk recording.
	InputPushToTalkDown Input = "push-to-talk-down"
	// InputPushToTalkUp stops a push-to-talk recording.
	InputPushToTalkUp Input = "push-to-talk-up"
	// InputEditDown starts a recording that says how to edit the selected
	// text.
	InputEditDown Input = "edit-down"
	// InputEditUp stops it.
	InputEditUp Input = "edit-up"
	// InputLock switches a push-to-talk recording to hands-free.
	InputLock Input = "lock"
	// InputHandsFree starts a hands-free recording, locks a push-to-talk
	// recording, or stops a hands-free recording.
	InputHandsFree Input = "hands-free"
	// InputStop stops the current recording (the floating bar's ■ button).
	InputStop Input = "stop"
	// InputCancel discards the current recording or dictation.
	InputCancel Input = "cancel"
	// InputRetry transcribes the last failed recording again.
	InputRetry Input = "retry"
	// InputDismissRetry drops the last failed recording.
	InputDismissRetry Input = "dismiss-retry"
	// InputPasteLast pastes the last transcript again.
	InputPasteLast Input = "paste-last"
	// InputCopyLast copies the last transcript to the clipboard.
	InputCopyLast Input = "copy-last"
)

// Outcome says how a dictation ended. It is set on the Update that returns
// the session to Idle.
type Outcome string

// Dictation outcomes.
const (
	// OutcomeNone means the update isn't the end of a dictation.
	OutcomeNone Outcome = ""
	// OutcomePasted means the text was pasted into the focused app.
	OutcomePasted Outcome = "pasted"
	// OutcomeCopied means pasting wasn't possible, so the text was left on
	// the clipboard for the user to paste ("Copied. Press Ctrl+V to paste.").
	OutcomeCopied Outcome = "copied"
	// OutcomeCanceled means the user canceled.
	OutcomeCanceled Outcome = "canceled"
	// OutcomeDiscarded means there was nothing to send or paste: the
	// recording was too short or the transcript was empty. No error is shown.
	OutcomeDiscarded Outcome = "discarded"
	// OutcomeFailed means a step failed. Err says which and why.
	OutcomeFailed Outcome = "failed"
)

// Update describes the session after a change. It never contains audio or
// text.
type Update struct {
	State State
	// HandsFree is true while recording in hands-free mode.
	HandsFree bool
	// RecordingStarted is when the current recording began, so the floating
	// bar can show elapsed time. Zero when not recording.
	RecordingStarted time.Time
	// Outcome is set when a dictation ends.
	Outcome Outcome
	// Err is set when Outcome is OutcomeFailed.
	Err error
	// CleanupFailed is true when cleanup failed and the raw transcript was
	// pasted instead ("Cleanup failed, pasted the raw transcript.").
	CleanupFailed bool
	// CanRetry is true while a failed recording is kept for Retry.
	CanRetry bool
}

// Setup is what one dictation works with. It's requested again for every
// dictation, so changed settings apply to the next one.
type Setup struct {
	Mode settings.Mode
	// App is the name of the app the user dictates into, if known.
	App         string
	Transcriber Transcriber
	// Style is the style to apply. settings.StyleRaw skips the Cleaner.
	Style settings.Style
	// Cleaner is required unless Style is settings.StyleRaw.
	Cleaner Cleaner
	// Editor edits selected text. Nil if the mode can't do that.
	Editor Editor
	// Dictionary holds the user's words, as hints for both steps.
	Dictionary []string
	// Programming turns spoken code into code during cleanup.
	Programming bool
	// TranslateTo is the language to translate into during cleanup, if any.
	TranslateTo string
	// PressEnter presses Enter if the user ends with "press enter".
	PressEnter bool
	// Rewrite applies the user's text rules to the final text. Optional.
	Rewrite func(string) string
}

func (s Setup) validate() error {
	if s.Transcriber == nil {
		return errors.New("setup: transcriber is required")
	}
	if s.Style != settings.StyleRaw && s.Cleaner == nil {
		return fmt.Errorf("setup: cleaner is required for style %q", s.Style)
	}
	return nil
}

// Result describes a finished dictation, for history and usage.
type Result struct {
	// Raw is the transcript and Final the text the user got. For an edit, Raw
	// is what the user asked for.
	Raw, Final string
	// App is the name of the app the user dictated into, if known.
	App  string
	Mode settings.Mode
	// Style is the style that was applied: raw if cleanup failed, or
	// settings.StyleEdit.
	Style settings.Style
	// TranscribeModel and CleanupModel are the models used. CleanupModel is
	// empty without cleanup.
	TranscribeModel, CleanupModel string
	// Audio is the length of the recording.
	Audio time.Duration
	// InputTokens and OutputTokens were used by cleanup.
	InputTokens, OutputTokens int
	// Latency is the time from the end of the recording to the paste.
	Latency time.Duration
	// TranscribeTime is the part of it until the transcript was there, and
	// CleanupTime the part cleanup took.
	TranscribeTime, CleanupTime time.Duration
}

// Recorder captures audio from the microphone.
type Recorder interface {
	// Start begins capturing.
	Start(ctx context.Context) error
	// Stop ends capturing and returns what was recorded.
	Stop(ctx context.Context) (audio.Clip, error)
}

// Preparer is implemented by transcribers and cleaners that can get ready
// while the user is still speaking, such as by loading a model.
type Preparer interface {
	Prepare(ctx context.Context)
}

// Drafter is a transcriber that has a transcript ready in pauses, in case the
// recording ends there.
type Drafter interface {
	// PrepareDrafts is Prepare, and calls onDraft with the text so far.
	PrepareDrafts(ctx context.Context, onDraft func(text string))
}

// Transcriber turns audio into text.
type Transcriber interface {
	Transcribe(ctx context.Context, clip audio.Clip, opts provider.TranscribeOptions) (provider.Transcript, error)
}

// Cleaner cleans up a transcript in the selected style.
type Cleaner interface {
	Clean(ctx context.Context, text string, opts cleanup.Options) (cleanup.Result, error)
}

// Editor changes a text the way a spoken instruction says.
type Editor interface {
	Edit(ctx context.Context, text, instruction string, dictionary []string) (cleanup.Result, error)
}

// Paster puts text into the focused app.
type Paster interface {
	// Paste pastes text into the focused app, falling back to leaving it on
	// the clipboard when pasting isn't possible.
	Paste(ctx context.Context, text string) (paste.Result, error)
	// PressEnter presses the Enter key in the focused app, after its paste.
	PressEnter(ctx context.Context) error
	// Selection returns the text selected in the focused app.
	Selection(ctx context.Context) (string, error)
	// Copy puts text on the clipboard.
	Copy(ctx context.Context, text string) error
}
