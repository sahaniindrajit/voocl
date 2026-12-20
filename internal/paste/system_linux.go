package paste

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"

	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/portal"
	"github.com/sahaniindrajit/voocl/internal/x11"
)

// x11System implements system with an X server.
type x11System struct {
	conn *x11.Conn
	clip *clipboard
	log  *slog.Logger
}

func newSystem(ctx context.Context, opts Options) (system, error) {
	x, err := newX11System(ctx, opts.Logger)
	if err != nil {
		return nil, err
	}
	if portal.Needed() {
		return newWaylandSystem(x, opts), nil
	}
	return x, nil
}

func newX11System(ctx context.Context, log *slog.Logger) (*x11System, error) {
	conn, err := x11.Connect(ctx)
	if err != nil {
		return nil, err
	}
	clip, err := newClipboard(conn, log)
	if err != nil {
		conn.Close()
		return nil, err
	}
	return &x11System{conn: conn, clip: clip, log: log}, nil
}

func (s *x11System) close(ctx context.Context) { s.clip.close(ctx) }

func (s *x11System) canPaste() (ok bool, reason string) {
	if _, ok := s.conn.ActiveWindow(); !ok {
		return false, "no app is focused"
	}
	return true, ""
}

func (s *x11System) save(ctx context.Context) (snapshot, error) { return s.clip.save(ctx) }

func (s *x11System) setText(_ context.Context, text string, temporary bool) error {
	items, err := s.clip.textItems(text, temporary)
	if err != nil {
		return err
	}
	return s.clip.offer(selClipboard, items)
}

func (s *x11System) text(ctx context.Context) (string, error) {
	got, err := s.clip.read(ctx, selClipboard, utf8Text)
	if errors.Is(err, errNoFormat) {
		return "", nil
	}
	return string(got.data), err
}

func (s *x11System) restore(_ context.Context, saved snapshot) error {
	items, ok := saved.([]item)
	if !ok {
		return errors.New("restore the clipboard: not a snapshot")
	}
	return s.clip.offer(selClipboard, items)
}

func (s *x11System) sequence() uint32 { return s.clip.changes.Load() }

var modifierSyms = []xproto.Keysym{
	x11.SymControlL, x11.SymControlR, x11.SymAltL, x11.SymAltR,
	x11.SymShiftL, x11.SymShiftR, x11.SymSuperL, x11.SymSuperR,
}

// heldModifiers returns the keycodes of held modifier keys.
func (s *x11System) heldModifiers() ([]byte, error) {
	down, err := s.conn.KeysDown()
	if err != nil {
		return nil, err
	}
	keyboard, err := s.conn.Keyboard()
	if err != nil {
		return nil, err
	}
	var held []byte
	for _, code := range keyboard.Codes() {
		if down(code) && slices.ContainsFunc(keyboard.Syms(code), func(sym xproto.Keysym) bool { return slices.Contains(modifierSyms, sym) }) {
			held = append(held, code)
		}
	}
	return held, nil
}

func (s *x11System) modifiersHeld() bool {
	held, err := s.heldModifiers()
	return err == nil && len(held) > 0
}

func (s *x11System) releaseModifiers() error {
	held, err := s.heldModifiers()
	if err != nil {
		return err
	}
	for _, code := range held {
		if err := s.conn.SendKey(code, false); err != nil {
			return err
		}
	}
	return nil
}

// The programs that use Ctrl+V for something else. Names are from their
// windows (WM_CLASS), in lower case.
var (
	// terminals paste with Ctrl+Shift+V.
	terminals = []string{
		"alacritty", "com.mitchellh.ghostty", "deepin-terminal", "foot", "gnome-terminal", "gnome-terminal-server", "guake",
		"hyper", "kgx", "kitty", "konsole", "lxterminal", "mate-terminal", "org.gnome.console", "org.gnome.ptyxis",
		"org.wezfurlong.wezterm", "ptyxis", "qterminal", "sakura", "st-256color", "tabby", "terminator", "terminology",
		"tilda", "tilix", "warp", "wezterm", "xfce4-terminal", "yakuake",
	}
	// oldTerminals paste what's selected elsewhere, with Shift+Insert.
	oldTerminals = []string{"xterm", "uxterm", "urxvt", "rxvt"}
)

func (s *x11System) sendPaste() error {
	class := ""
	if w, ok := s.conn.ActiveWindow(); ok {
		class = strings.ToLower(s.conn.Class(w))
	}
	switch {
	case slices.Contains(terminals, class):
		return s.press(x11.SymControlL, x11.SymShiftL, 'v')
	case slices.Contains(oldTerminals, class):
		items, err := s.clip.save(context.Background()) // our own text, so this doesn't wait for anyone
		if err != nil {
			return err
		}
		if err := s.clip.offer(selPrimary, items); err != nil {
			return err
		}
		return s.press(x11.SymShiftL, x11.SymInsert)
	}
	return s.press(x11.SymControlL, 'v')
}

// sendCopy presses Ctrl+Insert. Unlike Ctrl+C, it doesn't stop programs in a
// terminal when nothing is selected.
func (s *x11System) sendCopy() error { return s.press(x11.SymControlL, x11.SymInsert) }

func (s *x11System) sendEnter() error { return s.press(x11.SymReturn) }

// press presses a key combination.
func (s *x11System) press(syms ...xproto.Keysym) error {
	keyboard, err := s.conn.Keyboard()
	if err != nil {
		return err
	}
	codes := make([]byte, 0, len(syms))
	for _, sym := range syms {
		code, ok := keyboard.Find(sym)
		if !ok && sym == 'v' {
			// In other alphabets, apps look at where the key is.
			const keyV = 55
			code, ok = keyV, true
		}
		if !ok {
			return fmt.Errorf("the keyboard layout has no key for %#x", sym)
		}
		codes = append(codes, code)
	}
	return s.conn.PressKeys(codes...)
}

func (s *x11System) focusLastApp() bool {
	windows := s.conn.AppWindows()
	if len(windows) == 0 {
		return false
	}
	if err := s.conn.Activate(windows[0]); err != nil {
		s.log.Warn("switch to the last app", "err", err)
		return false
	}
	return true
}
