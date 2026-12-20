package x11

import (
	"encoding/binary"
	"fmt"
	"os"
	"slices"
	"strings"

	"github.com/jezek/xgb/xproto"
)

// Atom returns the server's number for a name.
func (c *Conn) Atom(name string) (xproto.Atom, error) {
	c.atomsMu.Lock()
	defer c.atomsMu.Unlock()
	if atom, ok := c.atoms[name]; ok {
		return atom, nil
	}
	reply, err := xproto.InternAtom(c.Conn, false, uint16(len(name)), name).Reply()
	if err != nil {
		return 0, fmt.Errorf("look up %s: %w", name, err)
	}
	c.atoms[name] = reply.Atom
	return reply.Atom, nil
}

// AtomName returns the name for a number, or "" if there's none.
func (c *Conn) AtomName(atom xproto.Atom) string {
	c.atomsMu.Lock()
	defer c.atomsMu.Unlock()
	for name, a := range c.atoms {
		if a == atom {
			return name
		}
	}
	reply, err := xproto.GetAtomName(c.Conn, atom).Reply()
	if err != nil {
		return ""
	}
	c.atoms[reply.Name] = atom
	return reply.Name
}

// Property returns a property of a window, or nil if it has none.
func (c *Conn) Property(w xproto.Window, name string) []byte {
	const maxWords = 1 << 16
	atom, err := c.Atom(name)
	if err != nil {
		return nil
	}
	reply, err := xproto.GetProperty(c.Conn, false, w, atom, xproto.GetPropertyTypeAny, 0, maxWords).Reply()
	if err != nil {
		return nil // the window is gone
	}
	return reply.Value
}

// numbers returns a property that's a list of numbers, such as windows.
func (c *Conn) numbers(w xproto.Window, name string) []uint32 {
	var list []uint32
	for b := c.Property(w, name); len(b) >= 4; b = b[4:] {
		list = append(list, binary.LittleEndian.Uint32(b))
	}
	return list
}

func (c *Conn) hasAtom(w xproto.Window, property string, names ...string) bool {
	list := c.numbers(w, property)
	return slices.ContainsFunc(names, func(name string) bool {
		atom, err := c.Atom(name)
		return err == nil && slices.Contains(list, uint32(atom))
	})
}

// ActiveWindow returns the window the user is working in. ok is false if
// that's none, such as when the desktop has the focus.
func (c *Conn) ActiveWindow() (w xproto.Window, ok bool) {
	if active := c.numbers(c.Root, "_NET_ACTIVE_WINDOW"); len(active) > 0 {
		w = xproto.Window(active[0])
	} else if focus, err := xproto.GetInputFocus(c.Conn).Reply(); err == nil && focus.Focus != xproto.InputFocusPointerRoot && focus.Focus != c.Root {
		w = focus.Focus // without a window manager
	}
	return w, w != 0 && !c.isShell(w)
}

// isShell reports whether a window is the desktop or a panel.
func (c *Conn) isShell(w xproto.Window) bool {
	return c.hasAtom(w, "_NET_WM_WINDOW_TYPE", "_NET_WM_WINDOW_TYPE_DESKTOP", "_NET_WM_WINDOW_TYPE_DOCK")
}

// AppWindows returns the windows of other apps that the user could have worked
// in, from top to bottom.
func (c *Conn) AppWindows() []xproto.Window {
	var windows []xproto.Window
	for _, id := range slices.Backward(c.numbers(c.Root, "_NET_CLIENT_LIST_STACKING")) {
		w := xproto.Window(id)
		if pid := c.numbers(w, "_NET_WM_PID"); len(pid) > 0 && int(pid[0]) == os.Getpid() {
			continue
		}
		if !c.isShell(w) && !c.hasAtom(w, "_NET_WM_STATE", "_NET_WM_STATE_HIDDEN", "_NET_WM_STATE_SKIP_TASKBAR") {
			windows = append(windows, w)
		}
	}
	return windows
}

// Class returns the name of the program a window belongs to, such as "Slack",
// or "".
func (c *Conn) Class(w xproto.Window) string {
	// Two strings that end with a zero: the instance and the class.
	instance, rest, _ := strings.Cut(string(c.Property(w, "WM_CLASS")), "\x00")
	class, _, _ := strings.Cut(rest, "\x00")
	if class == "" {
		return instance
	}
	return class
}

// Activate asks the window manager to switch to a window.
func (c *Conn) Activate(w xproto.Window) error {
	atom, err := c.Atom("_NET_ACTIVE_WINDOW")
	if err != nil {
		return err
	}
	const fromUser = 2 // as opposed to from an app, which may be refused
	e := xproto.ClientMessageEvent{Format: 32, Window: w, Type: atom, Data: xproto.ClientMessageDataUnionData32New([]uint32{fromUser, 0, 0, 0, 0})}
	const mask = xproto.EventMaskSubstructureNotify | xproto.EventMaskSubstructureRedirect
	if err := xproto.SendEventChecked(c.Conn, false, c.Root, mask, string(e.Bytes())).Check(); err != nil {
		return fmt.Errorf("switch window: %w", err)
	}
	return nil
}
