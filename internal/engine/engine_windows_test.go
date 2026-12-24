package engine

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/textrules"
	"github.com/sahaniindrajit/voocl/internal/win32"
	"github.com/sahaniindrajit/voocl/internal/win32/wintest"
)

func TestMain(m *testing.M) {
	if wintest.IsTextBoxProcess() {
		wintest.RunTextBoxProcess()
		return
	}
	os.Exit(m.Run())
}

// Virtual key codes only needed here.
const (
	vkEscape = 0x1B
	vkSpace  = 0x20
)

func key(vk uint16, up bool) win32.KeyEvent { return win32.KeyEvent{VK: vk, Up: up} }

// TestWholeDictation uses the real shortcuts, floating bar, clipboard and
// pasting. Only the microphone, the keyring and the providers are fakes.
func TestWholeDictation(t *testing.T) {
	wintest.LockDesktop(t)
	server := newProviderServer(t)
	fake := &fakeSystem{
		saved: map[keystore.Account]string{keystore.OpenAI: "good-key"},
		model: localmodel.Status{State: localmodel.StateMissing},
	}
	events := make(chan Event, 1000)
	opts := Options{ConfigDir: t.TempDir(), IconDir: t.TempDir(), ModelDir: t.TempDir(), OpenAIURL: server.URL + "/v1", OnEvent: func(e Event) { events <- e }}
	e, err := create(t.Context(), opts, clock.Real(), func(e *Engine) (parts, error) {
		p, err := systemParts(t.Context(), e, opts.ModelDir, e.clock, e.log)
		if err != nil {
			return p, err
		}
		p.recorder.Close()
		p.recorder, p.keys, p.model = fakeRecorder{fake}, fakeKeys{fake}, fakeModel{fake}
		return p, nil
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := e.UpdateSettings(t.Context(), func(s *settings.Settings) { s.Mode = settings.ModeOpenAI }); err != nil {
		t.Fatal(err)
	}
	if _, err := e.SaveWord(t.Context(), textrules.Word{Word: "Supabase", SoundsLike: "super base"}); err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- e.Run(ctx) }()
	defer func() {
		cancel()
		if err := <-done; err != nil {
			t.Errorf("Run() = %v", err)
		}
	}()

	waitState := func(want session.State) {
		t.Helper()
		timeout := time.After(waitLimit)
		for {
			select {
			case ev := <-events:
				if ev.Kind == EventSession && ev.State == want {
					return
				}
			case <-timeout:
				t.Fatalf("the session never was %s", want)
			}
		}
	}
	press := func(events ...win32.KeyEvent) {
		t.Helper()
		for _, ev := range events {
			if err := win32.SimulateUserKeys(ev); err != nil {
				t.Fatal(err)
			}
			time.Sleep(15 * time.Millisecond)
		}
	}
	waitText := func(box uintptr, want string) {
		t.Helper()
		for deadline := time.Now().Add(waitLimit); wintest.Text(box) != want; time.Sleep(10 * time.Millisecond) {
			if time.Now().After(deadline) {
				t.Fatalf("the text box has %q, want %q", wintest.Text(box), want)
			}
		}
	}

	box := wintest.StartTextBoxProcess(t)
	time.Sleep(300 * time.Millisecond) // the hook is installed by now

	// Push-to-talk: hold Ctrl+Alt, let go.
	press(key(win32.VKLCtrl, false), key(win32.VKLAlt, false))
	waitState(session.StateRecording)
	time.Sleep(session.MinRecording + 100*time.Millisecond)
	released := time.Now()
	press(key(win32.VKLAlt, true), key(win32.VKLCtrl, true))
	waitState(session.StateIdle)
	waitText(box, "Send it to Supabase.")
	t.Logf("release to pasted text: %v", time.Since(released).Round(time.Millisecond))

	// Paste last: Alt+Shift+Z.
	press(key(win32.VKLAlt, false), key(win32.VKLShift, false), key('Z', false), key('Z', true), key(win32.VKLShift, true), key(win32.VKLAlt, true))
	waitState(session.StateIdle)
	waitText(box, strings.Repeat("Send it to Supabase.", 2))

	// Esc discards a recording.
	press(key(win32.VKLCtrl, false), key(win32.VKLAlt, false))
	waitState(session.StateRecording)
	press(key(vkEscape, false), key(vkEscape, true), key(win32.VKLAlt, true), key(win32.VKLCtrl, true))
	waitState(session.StateIdle)

	// Hands-free: Ctrl+Alt+Space starts and stops.
	handsFree := []win32.KeyEvent{key(win32.VKLCtrl, false), key(win32.VKLAlt, false), key(vkSpace, false), key(vkSpace, true), key(win32.VKLAlt, true), key(win32.VKLCtrl, true)}
	press(handsFree...)
	waitState(session.StateRecording)
	time.Sleep(session.MinRecording + 100*time.Millisecond)
	press(handsFree...)
	waitState(session.StateIdle)
	waitText(box, strings.Repeat("Send it to Supabase.", 3))

	if entries, err := e.History(t.Context(), history.Query{Limit: 10}); err != nil || len(entries) != 2 {
		t.Errorf("history has %d entries, %v, want the two dictations", len(entries), err)
	}
}

var _ recorder = (*audio.Recorder)(nil)
