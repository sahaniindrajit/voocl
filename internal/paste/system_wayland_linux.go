package paste

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/sahaniindrajit/voocl/internal/portal"
)

const (
	// permissionFile remembers the user's decision.
	permissionFile = "desktop-permission.json"
	// pressTimeout is how long pressing keys may take. It ends early if the
	// desktop asks the user again, which needs its own moment.
	pressTimeout = 2 * time.Second
)

// Keys by their number in the Linux kernel. Where they are is the same in every
// layout.
const (
	codeEnter, codeLeftCtrl, codeLeftShift, codeInsert = 28, 29, 42, 110
)

// waylandSystem pastes in a Wayland session, where apps don't see each other.
// The desktop presses the keys, if the user allows it. The clipboard is the one
// of the X server that runs there for older apps.
type waylandSystem struct {
	*x11System

	path     string // the permission file
	keysHeld func() bool

	using sync.Mutex // held while the desktop is asked or keys are pressed

	mu    sync.Mutex // guards the fields below
	state permissionState
	// open is set where the desktop would ask every time. Otherwise, the
	// connection is only there while keys are pressed, because desktops show
	// in their panel that an app controls them.
	open *keyboard
}

type permissionState struct {
	// Token stands for the user's permission. It only works for Voocl.
	Token  string `json:"token,omitempty"`
	Denied bool   `json:"denied,omitempty"`

	missing bool
	// stale is set when the token didn't work right away. The desktop may want
	// to ask the user again.
	stale bool
}

type keyboard struct {
	*portal.Keyboard
	conn *portal.Conn
}

func (k *keyboard) close() {
	k.Close()
	k.conn.Close()
}

func newWaylandSystem(x *x11System, opts Options) *waylandSystem {
	s := &waylandSystem{x11System: x, path: filepath.Join(opts.Dir, permissionFile), keysHeld: opts.KeysHeld}
	if s.keysHeld == nil {
		s.keysHeld = func() bool { return false }
	}
	data, err := os.ReadFile(s.path)
	if err == nil {
		err = json.Unmarshal(data, &s.state)
	}
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		s.log.Warn("read the permission to paste", "err", err)
	}
	return s
}

func (s *waylandSystem) permission() Permission {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch {
	case s.open != nil:
		return PermissionGranted
	case s.state.missing:
		return PermissionMissing
	case s.state.Denied:
		return PermissionDenied
	case s.state.Token == "" || s.state.stale:
		return PermissionUnasked
	}
	return PermissionGranted
}

func (s *waylandSystem) ask(ctx context.Context, fresh bool) error {
	s.using.Lock()
	defer s.using.Unlock()
	if s.permission() == PermissionDenied && !fresh {
		return nil
	}
	k, err := s.connect(ctx)
	if errors.Is(err, portal.ErrDenied) || portal.IsMissing(err) {
		s.log.Info("no permission to press keys", "reason", err)
		return nil
	}
	if err != nil {
		return err
	}
	s.done(k)
	return nil
}

// connect gets the keyboard from the desktop, which asks the user if it has to.
// The caller must hold using and call done afterwards.
func (s *waylandSystem) connect(ctx context.Context) (*keyboard, error) {
	s.mu.Lock()
	open, state := s.open, s.state
	s.open = nil
	s.mu.Unlock()
	if open != nil {
		select {
		case <-open.Ended():
			open.close()
		default:
			return open, nil
		}
	}
	conn, err := portal.Connect(ctx, portal.AppID, s.log)
	if err != nil {
		return nil, err
	}
	keys, token, err := conn.Keyboard(ctx, state.Token)
	if err != nil {
		conn.Close()
		switch {
		case errors.Is(err, portal.ErrDenied):
			state = permissionState{Denied: true}
		case portal.IsMissing(err):
			state.missing = true
		default:
			state.stale = true
		}
		s.remember(state)
		return nil, err
	}
	s.remember(permissionState{Token: token})
	return &keyboard{keys, conn}, nil
}

// done ends the connection, unless the desktop would ask again next time.
func (s *waylandSystem) done(k *keyboard) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.state.Token == "" {
		s.open = k
		return
	}
	k.close()
}

func (s *waylandSystem) remember(state permissionState) {
	s.mu.Lock()
	before := s.state
	s.state = state
	s.mu.Unlock()
	if state.Token == before.Token && state.Denied == before.Denied {
		return
	}
	data, err := json.Marshal(state)
	if err == nil {
		err = os.WriteFile(s.path, data, 0o600)
	}
	if err != nil {
		s.log.Warn("save the permission to paste", "err", err)
	}
}

func (s *waylandSystem) pressCodes(codes ...int32) error {
	ctx, cancel := context.WithTimeout(context.Background(), pressTimeout)
	defer cancel()
	s.using.Lock()
	defer s.using.Unlock()
	k, err := s.connect(ctx)
	if err != nil {
		return err
	}
	defer s.done(k)
	return k.Press(ctx, codes...)
}

// canPaste only looks at the permission. Which app has the focus, or whether
// any does, is a secret on Wayland.
func (s *waylandSystem) canPaste() (ok bool, reason string) {
	if p := s.permission(); p != PermissionGranted {
		return false, fmt.Sprintf("permission to press keys is %s", p)
	}
	return true, ""
}

func (s *waylandSystem) modifiersHeld() bool { return s.keysHeld() }

func (s *waylandSystem) releaseModifiers() error {
	return errors.New("the keys of a shortcut are still held")
}

// waylandSnapshot is the user's clipboard, and the text that's selected
// elsewhere.
type waylandSnapshot struct {
	clipboard snapshot
	selected  []item
}

func (s *waylandSystem) save(ctx context.Context) (snapshot, error) {
	saved, err := s.x11System.save(ctx)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, saveBudget)
	defer cancel()
	var selected []item
	if got, err := s.clip.read(ctx, selPrimary, utf8Text); err == nil { // losing it doesn't hurt much
		selected, _ = s.clip.textItems(string(got.data), false)
	}
	return waylandSnapshot{saved, selected}, nil
}

func (s *waylandSystem) restore(ctx context.Context, saved snapshot) error {
	w, ok := saved.(waylandSnapshot)
	if !ok {
		return errors.New("restore the clipboard: not a snapshot")
	}
	return errors.Join(s.x11System.restore(ctx, w.clipboard), s.clip.offer(selPrimary, w.selected))
}

// sendPaste presses Shift+Insert, which pastes in apps and terminals alike.
// Some terminals take the text that's selected instead of the clipboard's, so
// the text is in both.
func (s *waylandSystem) sendPaste() error {
	items, err := s.clip.save(context.Background()) // our own text, so this doesn't wait for anyone
	if err != nil {
		return err
	}
	if err := s.clip.offer(selPrimary, items); err != nil {
		return err
	}
	return s.pressCodes(codeLeftShift, codeInsert)
}

func (s *waylandSystem) sendCopy() error { return s.pressCodes(codeLeftCtrl, codeInsert) }

func (s *waylandSystem) sendEnter() error { return s.pressCodes(codeEnter) }

// focusLastApp can't work: apps don't see each other's windows.
func (s *waylandSystem) focusLastApp() bool { return false }

func (s *waylandSystem) close(ctx context.Context) {
	s.mu.Lock()
	if s.open != nil {
		s.open.close()
		s.open = nil
	}
	s.mu.Unlock()
	s.x11System.close(ctx)
}
