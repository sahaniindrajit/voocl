package engine

import (
	"context"
	"time"

	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/overlay"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/sound"
)

// saveLimit keeps a blocked database from holding up the next dictation.
const saveLimit = 2 * time.Second

// onHotkey runs on the hook's thread, so it only passes the event on.
func (e *Engine) onHotkey(ev hotkey.Event) {
	if ev == hotkey.EventDesktopChanged {
		e.emit(Event{Kind: EventSettings})
		return
	}
	inputs := map[hotkey.Event]session.Input{
		hotkey.EventPushToTalkDown: session.InputPushToTalkDown,
		hotkey.EventPushToTalkUp:   session.InputPushToTalkUp,
		hotkey.EventEditDown:       session.InputEditDown,
		hotkey.EventEditUp:         session.InputEditUp,
		hotkey.EventLock:           session.InputLock,
		hotkey.EventHandsFree:      session.InputHandsFree,
		hotkey.EventPasteLast:      session.InputPasteLast,
		hotkey.EventCopyLast:       session.InputCopyLast,
		hotkey.EventCancel:         session.InputCancel,
	}
	e.session.Send(inputs[ev])
}

func (e *Engine) onBarAction(a overlay.Action) {
	inputs := map[overlay.Action]session.Input{
		overlay.ActionStop:    session.InputStop,
		overlay.ActionCancel:  session.InputCancel,
		overlay.ActionRetry:   session.InputRetry,
		overlay.ActionDismiss: session.InputDismissRetry,
	}
	e.session.Send(inputs[a])
}

// onMicrophoneFallback is called while recording starts.
func (e *Engine) onMicrophoneFallback() { e.fellBack.Store(true) }

// onUpdate shows the session's state. It runs on the session's goroutine.
func (e *Engine) onUpdate(u session.Update) {
	e.parts.hotkeys.SetSessionActive(u.State != session.StateIdle)
	if u.Err != nil {
		e.log.Warn("dictation failed", "error", u.Err)
	}
	e.parts.bar.Show(e.view(u))
	e.playTone(u)
	e.previous = u.State
	e.emit(Event{Kind: EventSession, State: u.State})
}

// playTone plays the sound for an update, and silences other sounds while
// recording if the user wants that.
func (e *Engine) playTone(u session.Update) {
	st := e.Settings()
	tone, ok := toneOf(u, e.previous)
	play := func() {
		if ok && st.Sounds {
			e.parts.play(tone)
		}
	}
	recording, before := u.State == session.StateRecording, e.previous == session.StateRecording
	switch {
	case recording && !before && st.MuteMedia:
		play()
		e.parts.speakers.Mute()
	case !recording && before:
		e.parts.speakers.Restore(play)
	default:
		play()
	}
}

// view translates an update for the floating bar.
func (e *Engine) view(u session.Update) overlay.View {
	switch u.State {
	case session.StateRecording:
		return overlay.View{Phase: overlay.Listening, HandsFree: u.HandsFree, Started: u.RecordingStarted}
	case session.StateTranscribing, session.StateCleaning, session.StatePasting:
		return overlay.View{Phase: overlay.Processing}
	}
	fellBack := e.fellBack.Swap(false)
	switch {
	case u.Outcome == session.OutcomeFailed:
		return overlay.View{Phase: overlay.Notice, Message: Message(u.Err), Problem: true, CanRetry: u.CanRetry}
	case u.Outcome == session.OutcomeCopied:
		return overlay.View{Phase: overlay.Notice, Message: msgCopied}
	case u.Outcome == session.OutcomePasted && u.CleanupFailed:
		return overlay.View{Phase: overlay.Notice, Message: msgCleanupFailed, Problem: true}
	case u.Outcome == session.OutcomePasted && fellBack:
		return overlay.View{Phase: overlay.Notice, Message: msgOtherMic}
	case u.Outcome == session.OutcomePasted:
		return overlay.View{Phase: overlay.Done}
	default:
		return overlay.View{Phase: overlay.Idle}
	}
}

// toneOf returns the sound for an update, if it has one. previous is the state
// before it.
func toneOf(u session.Update, previous session.State) (sound.Tone, bool) {
	switch {
	case u.State == session.StateRecording && previous != session.StateRecording:
		return sound.Start, true
	case u.State != session.StateRecording && previous == session.StateRecording && u.Outcome == session.OutcomeNone:
		return sound.Stop, true
	case u.Outcome == session.OutcomeFailed:
		return sound.Error, true
	}
	return 0, false
}

// onResult saves a finished dictation.
func (e *Engine) onResult(r session.Result) {
	ctx, cancel := context.WithTimeout(context.Background(), saveLimit)
	defer cancel()
	_, err := e.history.Add(ctx, history.Entry{
		Final: r.Final, Raw: r.Raw, AppName: r.App, Mode: r.Mode, Style: r.Style,
		TranscribeModel: r.TranscribeModel, CleanupModel: r.CleanupModel,
		Audio: r.Audio, InputTokens: r.InputTokens, OutputTokens: r.OutputTokens, Latency: r.Latency,
	})
	if err != nil {
		e.log.Error("save dictation", "error", err)
		return
	}
	e.log.Info("dictation done", "mode", r.Mode, "style", r.Style, "audio", r.Audio.Round(time.Millisecond), "latency", r.Latency.Round(time.Millisecond),
		"transcribe", r.TranscribeTime.Round(time.Millisecond), "cleanup", r.CleanupTime.Round(time.Millisecond))
	if app := e.app.Load(); app != nil && app.Name == r.App {
		e.saveIcon(*app)
	}
	e.emit(Event{Kind: EventHistory})
}
