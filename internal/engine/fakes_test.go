package engine

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/hotkey"
	"github.com/sahaniindrajit/voocl/internal/keystore"
	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/overlay"
	"github.com/sahaniindrajit/voocl/internal/paste"
	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/sound"
)

const waitLimit = 10 * time.Second

// fakeSystem stands in for everything outside the engine.
type fakeSystem struct {
	mu       sync.Mutex
	starts   int
	devices  []audio.Device
	pasted   []string
	copied   []string
	enters   int
	selected string // text in the focused app
	focused  int
	bindings hotkey.Bindings
	active   bool
	views    []overlay.View
	always   bool
	saved    map[keystore.Account]string
	keyReads int
	tones    []sound.Tone
	sounds   []string // tones and muting, in order
	late     sync.WaitGroup
	model    localmodel.Status
	download func(ctx context.Context) error
	unloaded int
	spoken   string // what the local model hears
	captured hotkey.Shortcut
	pasteErr error
	app      activeapp.App // has the focus
	icon     []byte        // of app

	desktop    *hotkey.Desktop // set where it decides about shortcuts
	permission paste.Permission
	asked      []string // what the user had to decide, in order
	askErr     error
	keyringErr error
}

func (f *fakeSystem) with(change func()) {
	f.mu.Lock()
	defer f.mu.Unlock()
	change()
}

// speech2s is two seconds of sound.
func speech2s() audio.Clip {
	c := audio.Clip{SampleRate: audio.SampleRate, Samples: make([]int16, 2*audio.SampleRate)}
	for i := range c.Samples {
		c.Samples[i] = int16(i % 5000)
	}
	return c
}

type fakeRecorder struct{ *fakeSystem }

func (f fakeRecorder) Start(context.Context) error {
	f.with(func() { f.starts++ })
	return nil
}
func (f fakeRecorder) Stop(context.Context) (audio.Clip, error) { return speech2s(), nil }
func (f fakeRecorder) Devices() ([]audio.Device, error)         { return f.devices, nil }
func (f fakeRecorder) Level() float32                           { return 0.5 }
func (f fakeRecorder) Close()                                   {}

type fakePaster struct{ *fakeSystem }

func (f fakePaster) Paste(_ context.Context, text string) (paste.Result, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.pasted = append(f.pasted, text)
	return paste.Result{}, f.pasteErr
}
func (f fakePaster) PressEnter(context.Context) error {
	f.with(func() { f.enters++ })
	return nil
}
func (f fakePaster) Selection(context.Context) (string, error) {
	if f.selected == "" {
		return "", paste.ErrNoSelection
	}
	return f.selected, nil
}
func (f fakePaster) Copy(_ context.Context, text string) error {
	f.with(func() { f.copied = append(f.copied, text) })
	return nil
}
func (f fakePaster) FocusLastApp(context.Context) bool {
	f.with(func() { f.focused++ })
	return true
}
func (f fakePaster) Close(context.Context) {}
func (f fakePaster) Permission() paste.Permission {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.permission
}
func (f fakePaster) AskPermission(context.Context) error {
	f.with(func() { f.asked, f.permission = append(f.asked, "paste"), paste.PermissionGranted })
	return nil
}
func (f fakePaster) CheckPermission(context.Context) error {
	f.with(func() { f.asked = append(f.asked, "check") })
	return nil
}

type fakeHotkeys struct{ *fakeSystem }

func (f fakeHotkeys) Run(ctx context.Context) error { <-ctx.Done(); return nil }
func (f fakeHotkeys) SetBindings(b hotkey.Bindings) { f.with(func() { f.bindings = b }) }
func (f fakeHotkeys) SetSessionActive(active bool)  { f.with(func() { f.active = active }) }
func (f fakeHotkeys) Desktop() *hotkey.Desktop      { return f.desktop }
func (f fakeHotkeys) AskDesktop(context.Context) error {
	f.with(func() { f.asked = append(f.asked, "shortcuts") })
	return f.askErr
}
func (f fakeHotkeys) Configure(context.Context) error {
	f.with(func() { f.asked = append(f.asked, "configure") })
	return nil
}
func (f fakeHotkeys) Capture(_ context.Context, held func(hotkey.Modifiers)) (hotkey.Shortcut, error) {
	if f.captured.Mods != 0 {
		held(f.captured.Mods)
	}
	return f.captured, f.captured.Validate()
}

// fakeSpeakers records muting among the tones.
type fakeSpeakers struct{ *fakeSystem }

func (f fakeSpeakers) Run(ctx context.Context) { <-ctx.Done() }
func (f fakeSpeakers) Mute()                   { f.with(func() { f.sounds = append(f.sounds, "mute") }) }

// Restore calls then later and from elsewhere, like the real one.
func (f fakeSpeakers) Restore(then func()) {
	f.with(func() { f.sounds = append(f.sounds, "restore") })
	f.late.Go(func() {
		time.Sleep(5 * time.Millisecond)
		then()
	})
}

type fakeBar struct{ *fakeSystem }

func (f fakeBar) Run(ctx context.Context) error { <-ctx.Done(); return nil }
func (f fakeBar) Show(v overlay.View)           { f.with(func() { f.views = append(f.views, v) }) }
func (f fakeBar) SetAlwaysShow(on bool)         { f.with(func() { f.always = on }) }

type fakeKeys struct{ *fakeSystem }

func (f fakeKeys) Get(a keystore.Account) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.keyReads++
	return f.saved[a], f.keyringErr
}
func (f fakeKeys) Set(a keystore.Account, key string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.keyringErr == nil {
		f.saved[a] = key
	}
	return f.keyringErr
}
func (f fakeKeys) Delete(a keystore.Account) error {
	f.with(func() { delete(f.saved, a) })
	return nil
}

type fakeSpeech struct{ *fakeSystem }

func (f fakeSpeech) Transcribe(context.Context, audio.Clip, provider.TranscribeOptions) (provider.Transcript, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return provider.Transcript{Text: f.spoken, Model: "parakeet-tdt-0.6b-v2"}, nil
}
func (f fakeSpeech) PrepareDrafts(context.Context, func(string)) {}
func (f fakeSpeech) Unload(context.Context) error {
	f.with(func() { f.unloaded++ })
	return nil
}
func (f fakeSpeech) Close() {}

type fakeModel struct{ *fakeSystem }

func (f fakeModel) Status() localmodel.Status {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.model
}
func (f fakeModel) Ready() bool { return f.Status().State == localmodel.StateReady }
func (f fakeModel) Download(ctx context.Context) error {
	f.mu.Lock()
	download := f.download
	f.mu.Unlock()
	if download != nil {
		return download(ctx)
	}
	return nil
}
func (f fakeModel) Remove() error {
	f.with(func() { f.model.State = localmodel.StateMissing })
	return nil
}

// providerServer answers like OpenAI and Anthropic.
type providerServer struct {
	*httptest.Server

	mu       sync.Mutex
	key      string // the only key that works
	cleaned  string // the cleanup model's reply
	broken   bool   // cleanup fails
	requests []string
}

func newProviderServer(t *testing.T) *providerServer {
	t.Helper()
	s := &providerServer{key: "good-key", cleaned: "Send it to super base."}
	s.Server = httptest.NewServer(s)
	t.Cleanup(s.Close)
	return s
}

func (s *providerServer) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	body, _ := io.ReadAll(r.Body) // a broken request fails the test elsewhere
	s.mu.Lock()
	defer s.mu.Unlock()
	if r.URL.Path == "/" || r.Method == http.MethodHead {
		return // warming up the connection
	}
	s.requests = append(s.requests, r.URL.Path+"\n"+string(body))
	if r.Header.Get("Authorization") != "Bearer "+s.key && r.Header.Get("X-Api-Key") != s.key {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	reply := ""
	switch {
	case strings.HasSuffix(r.URL.Path, "/models"):
		reply = `{"data":[]}`
	case strings.HasSuffix(r.URL.Path, "/audio/transcriptions"):
		reply = `{"text":"um send it to super base"}`
	case s.broken:
		w.WriteHeader(http.StatusBadRequest)
		return
	case strings.HasSuffix(r.URL.Path, "/chat/completions"):
		reply = `{"model":"gpt-6-luna","choices":[{"message":{"content":"` + s.cleaned + `"},"finish_reason":"stop"}],"usage":{"prompt_tokens":300,"completion_tokens":8}}`
	case strings.HasSuffix(r.URL.Path, "/messages"):
		reply = `{"model":"claude-haiku-5-5","content":[{"type":"text","text":"` + s.cleaned + `"}],"stop_reason":"end_turn","usage":{"input_tokens":300,"output_tokens":8}}`
	}
	w.Header().Set("Content-Type", "application/json")
	_, _ = io.WriteString(w, reply) // the client notices
}

type harness struct {
	*Engine
	t      *testing.T
	sys    *fakeSystem
	server *providerServer
	events chan Event
	stop   func()
}

// start runs an engine with fake parts. prepare can change them first.
func start(t *testing.T, prepare func(h *harness)) *harness {
	t.Helper()
	h := &harness{
		t: t, server: newProviderServer(t), events: make(chan Event, 1000),
		sys: &fakeSystem{saved: map[keystore.Account]string{}, spoken: "um hello there", model: localmodel.Status{State: localmodel.StateReady}},
	}
	opts := Options{
		ConfigDir: t.TempDir(), IconDir: t.TempDir(), ModelDir: t.TempDir(),
		OpenAIURL: h.server.URL + "/v1", AnthropicURL: h.server.URL,
		OnEvent: func(e Event) { h.events <- e },
	}
	e, err := create(t.Context(), opts, clock.Real(), func(*Engine) (parts, error) {
		f := h.sys
		return parts{
			recorder: fakeRecorder{f}, paster: fakePaster{f}, hotkeys: fakeHotkeys{f}, bar: fakeBar{f},
			speakers: fakeSpeakers{f}, keys: fakeKeys{f}, speech: fakeSpeech{f}, model: fakeModel{f},
			currentApp:  func() activeapp.App { return f.app },
			openApps:    func() []activeapp.App { return []activeapp.App{f.app} },
			appsVisible: func() bool { return true },
			iconOf:      func(activeapp.App) ([]byte, error) { return f.icon, nil },
			play: func(tone sound.Tone) {
				f.with(func() { f.tones, f.sounds = append(f.tones, tone), append(f.sounds, fmt.Sprint("tone ", int(tone))) })
			},
		}, nil
	})
	if err != nil {
		t.Fatal(err)
	}
	h.Engine = e
	if prepare != nil {
		prepare(h)
	}
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan error, 1)
	go func() { done <- e.Run(ctx) }()
	stopped := false
	h.stop = func() {
		if stopped {
			return
		}
		stopped = true
		cancel()
		if err := <-done; err != nil {
			t.Errorf("Run() = %v", err)
		}
	}
	t.Cleanup(h.stop)
	return h
}

// dictate does a hands-free dictation and returns the final view of the bar.
func (h *harness) dictate() overlay.View {
	h.t.Helper()
	h.onHotkey(hotkey.EventHandsFree)
	h.onHotkey(hotkey.EventHandsFree)
	defer h.sys.late.Wait()
	return h.waitIdle()
}

// waitIdle waits for the dictation to end.
func (h *harness) waitIdle() overlay.View {
	h.t.Helper()
	timeout := time.After(waitLimit)
	for {
		select {
		case e := <-h.events:
			if e.Kind == EventSession && e.State == "idle" {
				h.sys.mu.Lock()
				defer h.sys.mu.Unlock()
				return h.sys.views[len(h.sys.views)-1]
			}
		case <-timeout:
			h.t.Fatal("the dictation didn't end")
		}
	}
}
