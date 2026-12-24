package engine

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/overlay"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/sound"
	"github.com/sahaniindrajit/voocl/internal/textrules"
)

func useMode(m settings.Mode) func(h *harness) {
	return func(h *harness) {
		h.t.Helper()
		h.sys.saved[keystore.OpenAI], h.sys.saved[keystore.Anthropic] = "good-key", "good-key"
		if err := h.UpdateSettings(h.t.Context(), func(s *settings.Settings) { s.Mode = m }); err != nil {
			h.t.Fatal(err)
		}
	}
}

func TestDictationInEveryMode(t *testing.T) {
	tests := []struct {
		mode             settings.Mode
		want             string
		wantStyle        settings.Style
		wantRequests     []string
		wantClean        string
		transcribedLocal bool
	}{
		{settings.ModeOpenAI, "Send it to Supabase.", settings.StyleClean, []string{"/v1/audio/transcriptions", "/v1/chat/completions"}, "gpt-6-luna", false},
		{settings.ModeClaude, "Send it to Supabase.", settings.StyleClean, []string{"/v1/messages"}, "claude-haiku-5-5", true},
		{settings.ModeLocal, "Hello there", settings.StyleClean, nil, "", true},
	}
	for _, tt := range tests {
		t.Run(string(tt.mode), func(t *testing.T) {
			h := start(t, useMode(tt.mode))
			if _, err := h.SaveWord(t.Context(), textrules.Word{Word: "Supabase", SoundsLike: "super base"}); err != nil {
				t.Fatal(err)
			}
			if v := h.dictate(); v != (overlay.View{Phase: overlay.Done}) {
				t.Errorf("the bar ends with %+v, want done", v)
			}
			if !slices.Equal(h.sys.pasted, []string{tt.want}) {
				t.Errorf("pasted %q, want %q", h.sys.pasted, tt.want)
			}
			if !slices.Equal(h.sys.tones, []sound.Tone{sound.Start, sound.Stop}) {
				t.Errorf("tones = %v", h.sys.tones)
			}
			var paths []string
			for _, r := range h.server.requests {
				path, body, _ := strings.Cut(r, "\n")
				paths = append(paths, path)
				if !strings.Contains(body, "Supabase") {
					t.Errorf("%s doesn't get the dictionary", path)
				}
			}
			if !slices.Equal(paths, tt.wantRequests) {
				t.Errorf("requests = %v, want %v", paths, tt.wantRequests)
			}
			entries, err := h.History(t.Context(), history.Query{Limit: 10})
			if err != nil || len(entries) != 1 {
				t.Fatalf("history = %+v, %v", entries, err)
			}
			e := entries[0]
			if e.Final != tt.want || e.Mode != tt.mode || e.Style != tt.wantStyle || e.CleanupModel != tt.wantClean {
				t.Errorf("entry = %+v", e)
			}
			if local := e.TranscribeModel == "parakeet-tdt-0.6b-v2"; local != tt.transcribedLocal {
				t.Errorf("transcribed with %s", e.TranscribeModel)
			}
			if free := e.CostUSD == 0; free != (tt.mode == settings.ModeLocal) {
				t.Errorf("cost = %v", e.CostUSD)
			}
			if sum, err := h.Usage(t.Context()); err != nil || sum.Today.Dictations != 1 {
				t.Errorf("usage = %+v, %v", sum.Today, err)
			}
			hours, err := h.WordsByHour(t.Context())
			if want := e.CreatedAt.Local().Hour(); err != nil || hours[want] != e.Words {
				t.Errorf("WordsByHour() = %v, %v; want %d words at %d", hours, err, e.Words, want)
			}
		})
	}
}

func TestNotReady(t *testing.T) {
	tests := []struct {
		name    string
		mode    settings.Mode
		prepare func(h *harness)
		want    string
	}{
		{"no OpenAI key", settings.ModeOpenAI, func(h *harness) { delete(h.sys.saved, keystore.OpenAI) }, "Add your OpenAI key in Settings."},
		{"no Anthropic key", settings.ModeClaude, func(h *harness) { delete(h.sys.saved, keystore.Anthropic) }, "Add your Anthropic key in Settings."},
		{"locked keyring", settings.ModeOpenAI, func(h *harness) { h.sys.keyringErr = errKeyring }, "Couldn't open your system's keyring. Unlock it and try again."},
		{"no model", settings.ModeLocal, func(h *harness) { h.sys.model.State = localmodel.StateMissing }, "Download the local model in Settings first."},
		{"no model for Claude", settings.ModeClaude, func(h *harness) { h.sys.model.State = localmodel.StateMissing }, "Download the local model in Settings first."},
		{"model is downloading", settings.ModeLocal, func(h *harness) { h.sys.model.State = localmodel.StateDownloading }, "The local model is still downloading."},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := start(t, func(h *harness) { useMode(tt.mode)(h); tt.prepare(h) })
			h.onHotkey(hotkey.EventPushToTalkDown)
			if v := h.waitIdle(); v.Message != tt.want || !v.Problem || v.CanRetry {
				t.Errorf("the bar shows %+v, want %q", v, tt.want)
			}
			if h.sys.starts != 0 {
				t.Error("the microphone was used")
			}
		})
	}
}

func TestProblemsDuringDictation(t *testing.T) {
	t.Run("rejected key can be retried", func(t *testing.T) {
		h := start(t, func(h *harness) { useMode(settings.ModeOpenAI)(h); h.sys.saved[keystore.OpenAI] = "old-key" })
		if v := h.dictate(); v.Message != "Your OpenAI key was rejected. Check it in Settings." || !v.CanRetry {
			t.Errorf("the bar shows %+v", v)
		}
		if err := h.SaveKey(t.Context(), keystore.OpenAI, "good-key"); err != nil {
			t.Fatal(err)
		}
		h.onBarAction(overlay.ActionRetry)
		if v := h.waitIdle(); v.Phase != overlay.Done || len(h.sys.pasted) != 1 {
			t.Errorf("after Retry the bar shows %+v, pasted %q", v, h.sys.pasted)
		}
	})
	t.Run("cleanup fails", func(t *testing.T) {
		h := start(t, func(h *harness) { useMode(settings.ModeOpenAI)(h); h.server.broken = true })
		if v := h.dictate(); v.Message != msgCleanupFailed {
			t.Errorf("the bar shows %+v", v)
		}
		if !slices.Equal(h.sys.pasted, []string{"um send it to super base"}) {
			t.Errorf("pasted %q, want the raw transcript", h.sys.pasted)
		}
	})
	t.Run("paste fails but the text is kept", func(t *testing.T) {
		h := start(t, func(h *harness) { h.sys.pasteErr = errors.New("no clipboard") })
		if v := h.dictate(); !v.Problem {
			t.Errorf("the bar shows %+v, want a problem", v)
		}
		if entries, err := h.History(t.Context(), history.Query{Limit: 1}); err != nil || len(entries) != 1 {
			t.Errorf("history = %v, %v, want the text", entries, err)
		}
	})
	t.Run("other microphone", func(t *testing.T) {
		h := start(t, nil)
		h.onMicrophoneFallback()
		if v := h.dictate(); v.Message != msgOtherMic || v.Problem {
			t.Errorf("the bar shows %+v", v)
		}
		if v := h.dictate(); v.Phase != overlay.Done {
			t.Errorf("the next time the bar shows %+v", v)
		}
	})
}

func TestUpdateSettings(t *testing.T) {
	h := start(t, nil)
	if got := h.sys.bindings.PushToTalk[0].String(); got != "Ctrl+Alt" {
		t.Errorf("push-to-talk at the start = %s", got)
	}
	err := h.UpdateSettings(t.Context(), func(s *settings.Settings) {
		s.Shortcuts.PushToTalk, s.Shortcuts.HandsFree = []string{"Ctrl+Win", "Mouse4"}, []string{"Ctrl+Win+Space"}
		s.AlwaysShowBar, s.Sounds = true, false
	})
	if err != nil {
		t.Fatal(err)
	}
	if h.sys.bindings.PushToTalk[0].String() != "Ctrl+Win" || !h.sys.always {
		t.Error("the new settings weren't applied")
	}
	h.dictate()
	if len(h.sys.tones) != 0 {
		t.Error("a sound was played although sounds are off")
	}
	tests := []struct {
		name   string
		change func(*settings.Settings)
		want   string
	}{
		{"same shortcut twice", func(s *settings.Settings) { s.Shortcuts.CopyLast = s.Shortcuts.PasteLast }, "That shortcut is already used for something else in Voocl."},
		{"one action has it twice", func(s *settings.Settings) { s.Shortcuts.HandsFree = []string{"F9", "f9"} }, "You already have that shortcut here."},
		{"hands-free without a key", func(s *settings.Settings) { s.Shortcuts.HandsFree = []string{"Ctrl+Shift"} }, "Add another key to it, such as a letter or Space."},
		{"no push-to-talk", func(s *settings.Settings) { s.Shortcuts.PushToTalk = nil }, "Push-to-talk needs a shortcut."},
		{"a plain letter", func(s *settings.Settings) { s.Shortcuts.PushToTalk = []string{"A"} }, "Use at least two of Ctrl, Alt, Shift and Win, or one of them with another key."},
		{"unknown mode", func(s *settings.Settings) { s.Mode = "magic" }, msgUnknown},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			before := h.Settings()
			if err := h.UpdateSettings(t.Context(), tt.change); err == nil || Message(err) != tt.want {
				t.Errorf("UpdateSettings() = %v, message %q, want %q", err, Message(err), tt.want)
			}
			if !reflect.DeepEqual(h.Settings(), before) {
				t.Error("the settings changed anyway")
			}
		})
	}
	dir := h.opts.ConfigDir
	h.stop()
	data, err := os.ReadFile(filepath.Join(dir, settingsFile))
	if err != nil || !strings.Contains(string(data), `"Ctrl+Win"`) || strings.Contains(string(data), "key") {
		t.Errorf("settings file = %s, %v", data, err)
	}
}

func TestSaveKey(t *testing.T) {
	for _, a := range []keystore.Account{keystore.OpenAI, keystore.Anthropic} {
		t.Run(string(a), func(t *testing.T) {
			h := start(t, nil)
			err := h.SaveKey(t.Context(), a, "wrong-key")
			if provider.KindOf(err) != provider.KindKeyRejected {
				t.Errorf("SaveKey(wrong) = %v, want rejected", err)
			}
			if has, err := h.HasKey(a); has || err != nil {
				t.Errorf("HasKey() = %v, %v after a rejected key", has, err)
			}
			if err := h.SaveKey(t.Context(), a, "good-key"); err != nil {
				t.Errorf("SaveKey(good) = %v", err)
			}
			if has, err := h.HasKey(a); !has || err != nil {
				t.Errorf("HasKey() = %v, %v after saving", has, err)
			}
			if err := h.DeleteKey(a); err != nil {
				t.Fatal(err)
			}
			if has, _ := h.HasKey(a); has {
				t.Error("the key is still there after deleting it")
			}
		})
	}
}

var errKeyring = fmt.Errorf("read key: %w", keystore.ErrUnavailable)

func TestLockedKeyring(t *testing.T) {
	h := start(t, func(h *harness) { useMode(settings.ModeOpenAI)(h); h.sys.keyringErr = errKeyring })
	for range 3 {
		if has, err := h.HasKey(keystore.OpenAI); has || !errors.Is(err, keystore.ErrUnavailable) {
			t.Fatalf("HasKey() = %v, %v, want the keyring error", has, err)
		}
	}
	if h.sys.keyReads != 1 {
		t.Errorf("asked to unlock the keyring %d times, want once", h.sys.keyReads)
	}
	if err := h.SaveKey(t.Context(), keystore.OpenAI, "good-key"); !errors.Is(err, keystore.ErrUnavailable) {
		t.Errorf("SaveKey() = %v, want the keyring error", err)
	}
	h.sys.with(func() { h.sys.keyringErr = nil })
	h.dictate()
	if has, err := h.HasKey(keystore.OpenAI); !has || err != nil {
		t.Errorf("HasKey() = %v, %v after a dictation unlocked the keyring", has, err)
	}
}

// rawStyle keeps transcripts as they are, so tests can tell dictations apart.
func rawStyle(h *harness) {
	h.t.Helper()
	if err := h.UpdateSettings(h.t.Context(), func(s *settings.Settings) { s.Style = settings.StyleRaw }); err != nil {
		h.t.Fatal(err)
	}
}

func TestHistoryActions(t *testing.T) {
	h := start(t, rawStyle)
	h.dictate()
	h.sys.with(func() { h.sys.spoken = "second" })
	h.dictate()
	entries, err := h.History(t.Context(), history.Query{Limit: 10})
	if err != nil || len(entries) != 2 {
		t.Fatalf("history = %v, %v", entries, err)
	}
	first := entries[1]
	if err := h.CopyEntry(t.Context(), first.ID); err != nil || !slices.Equal(h.sys.copied, []string{"um hello there"}) {
		t.Errorf("copied %q, %v", h.sys.copied, err)
	}
	if err := h.PasteEntry(t.Context(), first.ID); err != nil {
		t.Fatal(err)
	}
	h.waitIdle()
	h.PasteLast(t.Context())
	h.waitIdle()
	if want := []string{"um hello there", "second", "um hello there", "second"}; !slices.Equal(h.sys.pasted, want) || h.sys.focused != 2 {
		t.Errorf("pasted %q after switching apps %d times, want %q after 2", h.sys.pasted, h.sys.focused, want)
	}
	if err := h.DeleteEntry(t.Context(), entries[0].ID); err != nil {
		t.Fatal(err)
	}
	h.PasteLast(t.Context())
	h.waitIdle()
	if last := h.sys.pasted[len(h.sys.pasted)-1]; last != "um hello there" {
		t.Errorf("Paste last gave %q after deleting the newest entry", last)
	}
	if err := h.RestoreEntry(t.Context(), first.ID); err != nil { // it wasn't deleted
		t.Fatal(err)
	}
	if n, err := h.HistoryCount(t.Context()); err != nil || n != 1 {
		t.Errorf("HistoryCount after restoring an entry that's there = %d, %v, want 1", n, err)
	}
	for range 2 { // the second time does nothing
		if err := h.RestoreEntry(t.Context(), entries[0].ID); err != nil {
			t.Fatal(err)
		}
	}
	if n, err := h.HistoryCount(t.Context()); err != nil || n != 2 {
		t.Errorf("HistoryCount after restoring = %d, %v, want 2", n, err)
	}
	if err := h.ClearHistory(t.Context()); err != nil {
		t.Fatal(err)
	}
	if n, err := h.HistoryCount(t.Context()); err != nil || n != 0 {
		t.Errorf("HistoryCount after clearing = %d, %v", n, err)
	}
	h.PasteLast(t.Context())
	h.dictate() // Paste last did nothing, or it would have been pasted before this
	if got := h.sys.pasted[5:]; !slices.Equal(got, []string{"second"}) {
		t.Errorf("after clearing history, pasted %q", got)
	}
}

func TestPasteLastAfterRestart(t *testing.T) {
	h := start(t, nil)
	h.dictate()
	opts := h.opts
	h.stop()
	again, err := New(t.Context(), opts)
	if err != nil {
		if errors.Is(err, audio.ErrUnsupported) {
			t.Skip("no audio support in this build")
		}
		t.Skipf("the real parts aren't available here: %v", err)
	}
	if last, err := again.lastText(t.Context()); err != nil || last != "Hello there" {
		t.Errorf("last text = %q, %v", last, err)
	}
	if err := again.Close(t.Context()); err != nil {
		t.Error(err)
	}
}

func TestModelDownload(t *testing.T) {
	t.Run("continues after a restart", func(t *testing.T) {
		started := make(chan struct{})
		start(t, func(h *harness) {
			h.sys.model = localmodel.Status{State: localmodel.StateMissing, Done: 5, Total: 10}
			h.sys.download = func(ctx context.Context) error { close(started); <-ctx.Done(); return ctx.Err() }
		})
		<-started // and quitting stops it, or the test never ends
	})
	t.Run("not without being asked", func(t *testing.T) {
		h := start(t, func(h *harness) {
			h.sys.model = localmodel.Status{State: localmodel.StateMissing, Total: 10}
			h.sys.download = func(context.Context) error { t.Error("download started"); return nil }
		})
		h.stop()
	})
	t.Run("pause", func(t *testing.T) {
		started := make(chan struct{})
		h := start(t, nil)
		h.sys.with(func() {
			h.sys.download = func(ctx context.Context) error { close(started); <-ctx.Done(); return ctx.Err() }
		})
		done := make(chan error, 1)
		go func() { done <- h.DownloadModel(t.Context()) }()
		<-started
		if err := h.DownloadModel(t.Context()); err != nil {
			t.Errorf("a second download = %v, want nothing", err)
		}
		h.CancelDownload()
		if err := <-done; err != nil {
			t.Errorf("DownloadModel() = %v after pausing, want nil", err)
		}
	})
	t.Run("remove", func(t *testing.T) {
		h := start(t, nil)
		if err := h.RemoveModel(t.Context()); err != nil || h.sys.unloaded != 1 || h.ModelStatus().State != localmodel.StateMissing {
			t.Errorf("RemoveModel() = %v, unloaded %d times, %+v", err, h.sys.unloaded, h.ModelStatus())
		}
	})
}

func TestCaptureShortcut(t *testing.T) {
	h := start(t, nil)
	h.sys.captured, _ = hotkey.Parse("Win+Tab") // used by the system everywhere
	for len(h.events) > 0 {
		<-h.events
	}
	got, usedFor, err := h.CaptureShortcut(t.Context())
	if err != nil || got != "Win+Tab" || usedFor == "" {
		t.Errorf("CaptureShortcut() = %q, %q, %v, want a warning", got, usedFor, err)
	}
	if e := <-h.events; e.Kind != EventShortcutHeld || e.Held != "Win" {
		t.Errorf("event while capturing = %+v, want Win held", e)
	}
	h.sys.captured, _ = hotkey.Parse("A")
	if _, _, err := h.CaptureShortcut(t.Context()); err == nil || Message(err) == msgUnknown {
		t.Errorf("CaptureShortcut() = %v for a plain letter", err)
	}
}

func TestBrokenSettingsFile(t *testing.T) {
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, settingsFile), []byte(`{"shortcuts":{"pushToTalk":"Banana"}}`), 0o600); err != nil {
		t.Fatal(err)
	}
	f := &fakeSystem{saved: map[keystore.Account]string{}}
	got, err := create(t.Context(), Options{ConfigDir: dir, IconDir: filepath.Join(dir, "icons"), ModelDir: dir}, nil, func(*Engine) (parts, error) {
		return parts{recorder: fakeRecorder{f}, paster: fakePaster{f}, hotkeys: fakeHotkeys{f}, bar: fakeBar{f}, keys: fakeKeys{f}, speech: fakeSpeech{f}, model: fakeModel{f}}, nil
	})
	if err == nil {
		t.Fatalf("create() without a clock = %v", got)
	}
	if f.bindings.PushToTalk[0].String() != "Ctrl+Alt" {
		t.Errorf("bindings = %+v, want the defaults", f.bindings)
	}
}
