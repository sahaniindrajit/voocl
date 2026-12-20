package hotkey

import (
	"context"
	"sync"
	"time"

	"github.com/sahaniindrajit/voocl/internal/portal"
)

const (
	// desktopRetry is how long to wait until connecting to the desktop again.
	desktopRetry = 5 * time.Second
	// settleTime is how long the user may need to let go of all keys after the
	// first one.
	settleTime = 150 * time.Millisecond
)

// Desktop describes shortcuts that the desktop manages instead of Voocl. The
// user changes them in the desktop's settings.
type Desktop struct {
	Status DesktopStatus
	// Shortcuts are the shortcuts by action, such as "Ctrl+Alt+Space". An
	// action is missing if the user didn't give it one.
	Shortcuts map[Action]string
	// Configurable is true if Configure works.
	Configurable bool
}

// DesktopStatus is what came of asking the desktop for shortcuts.
type DesktopStatus string

// Statuses of a desktop's shortcuts.
const (
	DesktopUnasked DesktopStatus = "unasked"
	// DesktopAsking means that the user has to answer, or that Voocl is
	// connecting.
	DesktopAsking   DesktopStatus = "asking"
	DesktopReady    DesktopStatus = "ready"
	DesktopDeclined DesktopStatus = "declined"
	// DesktopMissing means that this desktop has no shortcuts for apps.
	DesktopMissing DesktopStatus = "missing"
)

// Action is something that has a shortcut.
type Action string

// Actions a desktop can manage.
const (
	ActionPushToTalk    Action = "pushToTalk"
	ActionHandsFree     Action = "handsFree"
	ActionEditSelection Action = "editSelection"
	ActionPasteLast     Action = "pasteLast"
	ActionCopyLast      Action = "copyLast"
	ActionCancel        Action = "cancel"
)

// Repeats is how a desktop repeats the press of a shortcut while its keys are
// held. Zero if it doesn't.
type Repeats struct {
	// Delay is the time until the first repeat, and Interval the time between
	// the others.
	Delay, Interval time.Duration
}

// desktopState is what a Listener knows about the desktop's shortcuts.
type desktopState struct {
	askLater bool
	retry    time.Duration
	// repeats tells how the desktop repeats presses.
	repeats func(ctx context.Context) Repeats
	// ask makes Run ask the desktop again.
	ask chan struct{}

	mu        sync.Mutex
	current   *Desktop // nil where Voocl manages the shortcuts
	configure func(ctx context.Context) error
	// answered is closed and replaced when the desktop has answered.
	answered chan struct{}
	held     map[Action]bool
	released time.Time
}

func newDesktopState(askLater bool) *desktopState {
	s := &desktopState{askLater: askLater, retry: desktopRetry, ask: make(chan struct{}, 1), answered: make(chan struct{}), held: map[Action]bool{}}
	s.repeats = gnomeRepeats
	if portal.Needed() {
		s.current = &Desktop{Status: DesktopAsking}
		if askLater {
			s.current.Status = DesktopUnasked
		}
	}
	return s
}

// Desktop returns the desktop's shortcuts, or nil where Voocl manages them.
func (l *Listener) Desktop() *Desktop {
	l.desktop.mu.Lock()
	defer l.desktop.mu.Unlock()
	return l.desktop.current
}

// AskDesktop asks the desktop for shortcuts, if it hasn't agreed to them yet,
// and returns when the user has answered.
func (l *Listener) AskDesktop(ctx context.Context) error {
	d := l.desktop
	d.mu.Lock()
	current, answered := d.current, d.answered
	d.mu.Unlock()
	if current == nil {
		return ErrUnsupported
	}
	if current.Status == DesktopReady {
		return nil
	}
	if current.Status != DesktopAsking {
		select {
		case d.ask <- struct{}{}:
		default: // it's about to
		}
	}
	select {
	case <-answered:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Configure lets the user change the shortcuts in the desktop's settings.
func (l *Listener) Configure(ctx context.Context) error {
	l.desktop.mu.Lock()
	configure := l.desktop.configure
	l.desktop.mu.Unlock()
	if configure == nil {
		return ErrUnsupported
	}
	return configure(ctx)
}

// Held reports whether keys of a shortcut may still be down, as far as only the
// desktop's shortcuts tell. Elsewhere, the state of the keys is known.
func (l *Listener) Held() bool {
	l.desktop.mu.Lock()
	defer l.desktop.mu.Unlock()
	return len(l.desktop.held) > 0 || time.Since(l.desktop.released) < settleTime
}
