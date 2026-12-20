package desktop

import (
	"context"
	"sync"
	"sync/atomic"

	"github.com/wailsapp/wails/v3/pkg/application"

	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// tray is the icon next to the clock and its menu.
type tray struct {
	desktop *desktop
	icon    *application.SystemTray
	state   atomic.Value // the latest session.State

	mu        sync.Mutex
	recording bool
}

func newTray(d *desktop) *tray {
	t := &tray{desktop: d, icon: d.app.SystemTray.New()}
	t.icon.SetTooltip(appName)
	t.setIcon(false)
	t.icon.SetMenu(t.menu())
	// In the background: opening a window needs the UI thread, which calls this.
	t.icon.OnClick(func() { go d.openWindow() })
	// Built anew every time, so it shows the current microphones and mode. Where
	// the system shows the menu without asking, changed does that.
	t.icon.OnRightClick(func() {
		t.icon.SetMenu(t.menu())
		t.icon.OpenMenu()
	})
	return t
}

// menu returns the right-click menu (docs/SPEC.md §9).
func (t *tray) menu() *application.Menu {
	d := t.desktop
	st := d.engine.Settings()
	click := func(f func()) func(*application.Context) {
		return func(*application.Context) { go f() } // never block the UI thread
	}
	m := d.app.Menu.New()
	if version := d.UpdateReady(); version != "" {
		m.Add("Restart to update to " + version).OnClick(click(func() {
			if err := d.RestartToUpdate(context.Background()); err != nil {
				d.log.Error("update from the tray", "error", err)
			}
		}))
		m.AddSeparator()
	}
	m.Add("Open Voocl").OnClick(click(d.openWindow))
	m.AddSeparator()
	m.Add("Paste last transcript").OnClick(click(func() { d.engine.PasteLast(context.Background()) }))
	m.Add("Copy last transcript").OnClick(click(d.engine.CopyLast))
	m.AddSeparator()
	modes := m.AddSubmenu("Mode")
	for _, mode := range []struct {
		mode  settings.Mode
		label string
	}{{settings.ModeOpenAI, "OpenAI"}, {settings.ModeClaude, "Claude"}, {settings.ModeLocal, "Local"}} {
		modes.AddRadio(mode.label, st.Mode == mode.mode).OnClick(click(func() { d.setMode(mode.mode) }))
	}
	t.addMicrophones(m.AddSubmenu("Microphone"), st.MicrophoneID, click)
	m.AddSeparator()
	m.Add("Quit").OnClick(func(*application.Context) { d.app.Quit() })
	return m
}

func (t *tray) addMicrophones(m *application.Menu, chosen string, click func(func()) func(*application.Context)) {
	devices, err := t.desktop.engine.Microphones()
	if err != nil {
		t.desktop.log.Warn("list microphones", "error", err)
	}
	found := chosen == ""
	for _, dev := range devices {
		found = found || dev.ID == chosen
	}
	// A chosen microphone that's unplugged isn't in the list; the default one
	// is used meanwhile.
	m.AddRadio("System default", chosen == "" || !found).OnClick(click(func() { t.desktop.setMicrophone("") }))
	for _, dev := range devices {
		m.AddRadio(dev.Name, dev.ID == chosen).OnClick(click(func() { t.desktop.setMicrophone(dev.ID) }))
	}
}

// setState shows a session state in the background: the engine mustn't wait
// for the UI thread. Each update shows the latest state, so an update that
// runs late doesn't undo a newer one.
func (t *tray) setState(s session.State) {
	t.state.Store(s)
	go t.showState()
}

// showState changes the icon while recording.
func (t *tray) showState() {
	t.mu.Lock()
	defer t.mu.Unlock()
	s, _ := t.state.Load().(session.State)
	recording := s == session.StateRecording
	if recording == t.recording {
		return
	}
	t.recording = recording
	t.setIcon(recording)
	if !recording {
		t.changed() // there may be another microphone now
	}
}
