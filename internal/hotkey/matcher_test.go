package hotkey

import (
	"context"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"
)

// Physical keys used by the tests.
const (
	lctrl  Key = 0xA2
	rctrl  Key = 0xA3
	lalt   Key = 0xA4
	lshift Key = 0xA0
	lwin   Key = 0x5B
	f9     Key = 0x78
)

var keyNames = map[string]Key{
	"ctrl": lctrl, "rctrl": rctrl, "alt": lalt, "shift": lshift, "win": lwin,
	"space": KeySpace, "esc": KeyEscape, "f9": f9,
}

func mustParse(t *testing.T, texts ...string) []Shortcut {
	t.Helper()
	out := make([]Shortcut, 0, len(texts))
	for _, text := range texts {
		s, err := Parse(text)
		if err != nil {
			t.Fatal(err)
		}
		out = append(out, s)
	}
	return out
}

func defaultBindings(t *testing.T) Bindings {
	return Bindings{
		PushToTalk: mustParse(t, "Ctrl+Alt"),
		HandsFree:  mustParse(t, "Ctrl+Alt+Space"),
		PasteLast:  mustParse(t, "Alt+Shift+Z"),
	}
}

// play runs a script such as "+ctrl +alt 600 -alt" (press, press, wait
// 600 ms, release) and returns the events and the key events hidden from
// apps, in order.
func play(t *testing.T, m *matcher, script string) (events []Event, hidden []string) {
	t.Helper()
	now := time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)
	for step := range strings.FieldsSeq(script) {
		if step[0] != '+' && step[0] != '-' {
			d, err := time.ParseDuration(step + "ms")
			if err != nil {
				t.Fatal(err)
			}
			now = now.Add(d)
			continue
		}
		name := step[1:]
		key, ok := keyNames[name]
		if !ok {
			key = Key(strings.ToUpper(name)[0])
		}
		r := m.handle(key, step[0] == '+', now)
		events = append(events, r.events...)
		if r.swallow {
			hidden = append(hidden, step)
		}
		now = now.Add(10 * time.Millisecond)
	}
	return events, hidden
}

func TestMatcher(t *testing.T) {
	const down, up = EventPushToTalkDown, EventPushToTalkUp
	tests := []struct {
		name   string
		active bool
		modify func(*Bindings)
		script string
		events []Event
		hidden []string
	}{
		{name: "push to talk", script: "+ctrl +alt 900 -alt -ctrl", events: []Event{down, up}},
		{name: "push to talk, other order", script: "+alt +ctrl 900 -alt -ctrl", events: []Event{down, up}},
		{name: "right ctrl works too", script: "+rctrl +alt 900 -rctrl -alt", events: []Event{down, up}},
		{name: "key repeat of a modifier", script: "+ctrl +alt 600 +alt +alt +alt -alt -ctrl", events: []Event{down, up}},
		{name: "one modifier does nothing", script: "+ctrl -ctrl +alt -alt"},
		{name: "extra modifier held first", script: "+shift +ctrl +alt -alt -ctrl -shift"},
		{name: "hands-free", script: "+ctrl +alt +space -space -alt -ctrl", events: []Event{down, EventHandsFree}, hidden: []string{"+space", "-space"}},
		{name: "hands-free key repeat", script: "+ctrl +alt +space 500 +space 30 +space -space -alt -ctrl", events: []Event{down, EventHandsFree}, hidden: []string{"+space", "+space", "+space", "-space"}},
		{name: "space released last", script: "+ctrl +alt +space -alt -ctrl -space", events: []Event{down, EventHandsFree}, hidden: []string{"+space", "-space"}},
		{
			name:   "lock when hands-free is a different shortcut",
			modify: func(b *Bindings) { b.HandsFree = mustParse(t, "Ctrl+Shift+H") },
			script: "+ctrl +alt 700 +space -space -alt -ctrl", events: []Event{down, EventLock}, hidden: []string{"+space", "-space"},
		},
		{name: "another shortcut right away cancels", script: "+ctrl +alt +t -t -alt -ctrl", events: []Event{down, EventCancel}},
		{name: "third modifier right away cancels", script: "+ctrl +alt +shift -shift -alt -ctrl", events: []Event{down, EventCancel}},
		{name: "stray key later doesn't cancel", script: "+ctrl +alt 800 +t -t -alt -ctrl", events: []Event{down, up}},
		{name: "paste last", script: "+alt +shift +z -z -shift -alt", events: []Event{EventPasteLast}, hidden: []string{"+z", "-z"}},
		{name: "paste last needs exact modifiers", script: "+ctrl +shift +z -z -shift -ctrl"},
		{name: "unbound copy last", script: "+ctrl +shift +c -c -shift -ctrl"},
		{
			name:   "copy last",
			modify: func(b *Bindings) { b.CopyLast = mustParse(t, "Ctrl+Shift+F9") },
			script: "+ctrl +shift +f9 -f9 -shift -ctrl", events: []Event{EventCopyLast}, hidden: []string{"+f9", "-f9"},
		},
		{name: "esc passes through when idle", script: "+esc -esc"},
		{name: "esc cancels when active", active: true, script: "+esc -esc", events: []Event{EventCancel}, hidden: []string{"+esc", "-esc"}},
		{name: "esc cancels while holding push to talk", active: true, script: "+ctrl +alt 600 +esc -esc -alt -ctrl", events: []Event{down, EventCancel, up}, hidden: []string{"+esc", "-esc"}},
		{name: "ctrl+shift+esc still opens task manager", active: true, script: "+ctrl +shift +esc -esc -shift -ctrl"},
		{
			name:   "push to talk with a key",
			modify: func(b *Bindings) { b.PushToTalk = mustParse(t, "F9") },
			script: "+f9 500 +f9 30 +f9 600 -f9", events: []Event{down, up}, hidden: []string{"+f9", "+f9", "+f9", "-f9"},
		},
		{
			name:   "push to talk with modifiers and a key, modifier released first",
			modify: func(b *Bindings) { b.PushToTalk = mustParse(t, "Ctrl+F9") },
			script: "+ctrl +f9 900 -ctrl -f9", events: []Event{down, up}, hidden: []string{"+f9", "-f9"},
		},
		{
			name:   "two push to talk shortcuts",
			modify: func(b *Bindings) { b.PushToTalk = mustParse(t, "Ctrl+Win", "F9") },
			script: "+ctrl +win 900 -win -ctrl +f9 900 -f9", events: []Event{down, up, down, up}, hidden: []string{"+f9", "-f9"},
		},
		{
			name:   "ctrl+win preset leaves ctrl+win+d alone",
			modify: func(b *Bindings) { b.PushToTalk = mustParse(t, "Ctrl+Win") },
			script: "+ctrl +win +d -d -win -ctrl", events: []Event{down, EventCancel},
		},
		{name: "a hidden key whose release was missed works again", script: "+alt +shift +z 2000 +z -z -shift -alt", events: []Event{EventPasteLast, EventPasteLast}, hidden: []string{"+z", "+z", "-z"}},
		{name: "normal typing is untouched", active: true, script: "+h -h +shift +i -i -shift +space -space"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			b := defaultBindings(t)
			if tt.modify != nil {
				tt.modify(&b)
			}
			m := newMatcher(b)
			m.sessionActive = tt.active
			events, hidden := play(t, m, tt.script)
			if !slices.Equal(events, tt.events) {
				t.Errorf("events = %v, want %v", events, tt.events)
			}
			if !slices.Equal(hidden, tt.hidden) {
				t.Errorf("hidden = %v, want %v", hidden, tt.hidden)
			}
			if len(m.held) != 0 || len(m.swallow) != 0 || m.talking {
				t.Errorf("state left behind: held %v, swallow %v, talking %v", m.held, m.swallow, m.talking)
			}
		})
	}
}

func TestMatcherMasksMenus(t *testing.T) {
	tests := []struct {
		name string
		ptt  string
		keys []Key
		want bool
	}{
		{"alt", "Ctrl+Alt", []Key{lctrl, lalt}, true},
		{"win", "Ctrl+Win", []Key{lctrl, lwin}, true},
		{"ctrl and shift open no menu", "Ctrl+Shift", []Key{lctrl, lshift}, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			m := newMatcher(Bindings{PushToTalk: mustParse(t, tt.ptt)})
			m.handle(tt.keys[0], true, time.Time{})
			if r := m.handle(tt.keys[1], true, time.Time{}); r.mask != tt.want {
				t.Errorf("mask = %v, want %v", r.mask, tt.want)
			}
		})
	}
}

func TestMatcherRepeats(t *testing.T) {
	m := newMatcher(defaultBindings(t))
	start := time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)
	play(t, m, "+ctrl +alt")
	r := m.handle(KeySpace, true, start)
	if !slices.Equal(r.events, []Event{EventHandsFree}) || !r.swallow {
		t.Fatalf("pressing the shortcut = %+v, want hands-free, hidden", r)
	}
	// Two seconds is longer than repeatWindow: macOS can wait that long
	// before it repeats a held key.
	for i := range 3 {
		r = m.handleRepeat(KeySpace, start.Add(2*time.Second+time.Duration(i)*30*time.Millisecond))
		if len(r.events) != 0 || !r.swallow {
			t.Fatalf("repeat %d = %+v, want hidden without events", i, r)
		}
	}
	if r = m.handle(KeySpace, false, start.Add(3*time.Second)); !r.swallow {
		t.Error("the release of the shortcut's key reached apps")
	}
	if r = m.handleRepeat('A', start.Add(4*time.Second)); r.swallow || len(r.events) != 0 {
		t.Errorf("repeat of a key that isn't a shortcut = %+v, want nothing", r)
	}
}

func TestMatcherForgetsMissedReleases(t *testing.T) {
	m := newMatcher(defaultBindings(t))
	play(t, m, "+ctrl +alt 900")
	r := m.forget(m.heldKeys(), time.Time{})
	if !slices.Equal(r.events, []Event{EventPushToTalkUp}) {
		t.Errorf("events = %v, want one push-to-talk release", r.events)
	}
	if len(m.held) != 0 {
		t.Errorf("held = %v, want none", m.held)
	}
}

func newTestListener(t *testing.T) *Listener {
	t.Helper()
	l, err := New(Options{Bindings: defaultBindings(t), OnEvent: func(Event) {}})
	if err != nil {
		t.Fatal(err)
	}
	return l
}

// startTestCapture calls Capture and waits until the matcher is capturing.
func startTestCapture(ctx context.Context, l *Listener) (wait func() (Shortcut, error)) {
	type res struct {
		s   Shortcut
		err error
	}
	ch := make(chan res, 1)
	go func() {
		s, err := l.Capture(ctx, nil)
		ch <- res{s, err}
	}()
	for {
		l.mu.Lock()
		ready := l.matcher.capture != nil
		l.mu.Unlock()
		if ready {
			break
		}
		time.Sleep(time.Millisecond)
	}
	return func() (Shortcut, error) {
		r := <-ch
		return r.s, r.err
	}
}

func TestCapture(t *testing.T) {
	tests := []struct {
		name    string
		script  string
		want    string
		wantErr error
	}{
		{"modifier only", "+ctrl +win -win -ctrl", "Ctrl+Win", nil},
		{"three modifiers", "+ctrl +alt +shift -alt -ctrl -shift", "Ctrl+Alt+Shift", nil},
		{"with a key", "+ctrl +shift +space -space -shift -ctrl", "Ctrl+Shift+Space", nil},
		{"function key", "+f9 -f9", "F9", nil},
		{"esc cancels", "+esc -esc", "", ErrCaptureCanceled},
		{"plain letter is rejected", "+a -a", "", ErrInvalidShortcut},
		{"single modifier is rejected", "+ctrl -ctrl", "", ErrInvalidShortcut},
		{"release of the key that started it is ignored", "-space +ctrl +f9 -f9 -ctrl", "Ctrl+F9", nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			l := newTestListener(t)
			wait := startTestCapture(t.Context(), l)
			l.mu.Lock()
			events, _ := play(t, l.matcher, tt.script)
			l.mu.Unlock()
			got, err := wait()
			if !errors.Is(err, tt.wantErr) {
				t.Fatalf("Capture() = %v, want %v", err, tt.wantErr)
			}
			if err == nil && got.String() != tt.want {
				t.Errorf("Capture() = %s, want %s", got, tt.want)
			}
			if len(events) != 0 {
				t.Errorf("events during capture = %v, want none", events)
			}
			// Shortcuts work again afterwards.
			l.mu.Lock()
			events, _ = play(t, l.matcher, "+ctrl +alt 900 -alt -ctrl")
			l.mu.Unlock()
			if len(events) != 2 {
				t.Errorf("events after capture = %v, want push-to-talk", events)
			}
		})
	}
}

func TestCaptureStopsWithContext(t *testing.T) {
	l := newTestListener(t)
	ctx, cancel := context.WithCancel(t.Context())
	wait := startTestCapture(ctx, l)
	cancel()
	if _, err := wait(); !errors.Is(err, context.Canceled) {
		t.Fatalf("Capture() = %v, want context.Canceled", err)
	}
	if l.matcher.capture != nil {
		t.Error("still capturing after cancel")
	}
}

func TestCaptureTellsHeld(t *testing.T) {
	tests := []struct {
		name   string
		script string
		want   []string
	}{
		{"modifiers as they're pressed", "+ctrl +alt -alt -ctrl", []string{"Ctrl", "Ctrl+Alt"}},
		{"both sides count once", "+ctrl +rctrl +shift -shift", []string{"Ctrl", "Ctrl+Shift"}},
		{"a key ends it", "+ctrl +f9 -f9 -ctrl", []string{"Ctrl"}},
		{"nothing for a key alone", "+f9 -f9", nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			m := newMatcher(defaultBindings(t))
			var got []string
			m.startCapture(func(Shortcut, bool) {}, func(mods Modifiers) {
				got = append(got, Shortcut{Mods: mods}.String())
			})
			play(t, m, tt.script)
			if !slices.Equal(got, tt.want) {
				t.Errorf("held = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestListenerSetters(t *testing.T) {
	l := newTestListener(t)
	l.SetSessionActive(true)
	l.SetBindings(Bindings{PasteLast: mustParse(t, "F9")})
	events, _ := play(t, l.matcher, "+f9 -f9 +ctrl +alt -alt -ctrl +esc -esc")
	if want := []Event{EventPasteLast, EventCancel}; !slices.Equal(events, want) {
		t.Errorf("events = %v, want %v", events, want)
	}
	if _, err := New(Options{}); err == nil {
		t.Error("New() without OnEvent succeeded, want an error")
	}
}

func TestNeedsMouse(t *testing.T) {
	m := newMatcher(defaultBindings(t))
	if m.needsMouse() {
		t.Error("needsMouse() with keyboard shortcuts only")
	}
	m.startCapture(func(Shortcut, bool) {}, nil)
	if !m.needsMouse() {
		t.Error("needsMouse() = false while the user chooses a shortcut")
	}
	m.handle(Mouse4, true, time.Now())
	if !m.needsMouse() {
		t.Error("needsMouse() = false before the button's release")
	}
	if r := m.handle(Mouse4, false, time.Now()); !r.swallow || m.needsMouse() {
		t.Errorf("after the release: hidden %v, needsMouse() %v", r.swallow, m.needsMouse())
	}
	m.bindings.HandsFree = mustParse(t, "F9", "Ctrl+Mouse5")
	if !m.needsMouse() {
		t.Error("needsMouse() = false with a mouse shortcut")
	}
}

func TestEditShortcut(t *testing.T) {
	tests := []struct {
		name, shortcut, script string
		want                   []Event
	}{
		{"held", "Alt+Shift+E", "+alt +shift +e 900 -e -shift -alt", []Event{EventEditDown, EventEditUp}},
		{"modifier released first", "Alt+Shift+E", "+alt +shift +e 900 -alt -e -shift", []Event{EventEditDown, EventEditUp}},
		{"starts like push-to-talk", "Ctrl+Alt+E", "+ctrl +alt 100 +e 900 -e -alt -ctrl", []Event{EventPushToTalkDown, EventCancel, EventEditDown, EventEditUp}},
		{"one more modifier", "Ctrl+Alt+Shift", "+ctrl +alt 100 +shift 900 -shift -alt -ctrl", []Event{EventPushToTalkDown, EventCancel, EventEditDown, EventEditUp}},
		{"while dictating for longer", "Ctrl+Alt+E", "+ctrl +alt 900 +e -e -alt -ctrl", []Event{EventPushToTalkDown, EventPushToTalkUp}},
		{"hands-free", "Alt+Shift+E", "+alt +shift +e 900 +space -space -e -shift -alt", []Event{EventEditDown, EventLock}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			b := defaultBindings(t)
			b.EditSelection = mustParse(t, tt.shortcut)
			if events, _ := play(t, newMatcher(b), tt.script); !slices.Equal(events, tt.want) {
				t.Errorf("events = %v, want %v", events, tt.want)
			}
		})
	}
}
