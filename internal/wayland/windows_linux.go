package wayland

import (
	"context"
	"fmt"
	"slices"
)

// Window is another app's window.
type Window struct {
	// App names the program, usually like its desktop entry.
	App    string
	Active bool // it has the focus
	// Hidden is set for minimized windows and for ones that aren't in the
	// taskbar, such as the desktop itself.
	Hidden bool
}

// KDE Plasma's extension for taskbars.
const (
	windowManager = "org_kde_plasma_window_management"
	// windowVersion is the first version with the order of the windows as
	// an object of its own. Plasma 6 has it.
	windowVersion = 17
)

// States of a window.
const (
	stateActive      = 1 << 0
	stateMinimized   = 1 << 1
	stateSkipTaskbar = 1 << 12
)

// HasWindows reports whether the desktop tells which windows are open.
func (c *Conn) HasWindows() bool {
	version, ok := c.has(windowManager)
	return ok && version >= windowVersion
}

// Windows returns the windows on the desktop, the topmost one first. It's
// ErrUnsupported where the desktop keeps them secret: everywhere but on KDE
// Plasma, which shows them to apps that ask for it in their desktop entry.
//
// The desktop tells the windows' titles as well. They aren't read, because they
// can say what the user is working on.
func (c *Conn) Windows(ctx context.Context) ([]Window, error) {
	if !c.HasWindows() {
		return nil, fmt.Errorf("%w: windows", ErrUnsupported)
	}
	// The handlers run one after the other, and before the roundtrip that
	// waits for them ends, so they share these without a lock. After a
	// roundtrip that failed, nothing here is read.
	var ids, order []string
	manager := c.newID()
	c.handle(manager, func(opcode uint16, e *event) {
		if opcode == 4 { // window_with_uuid
			_ = e.uint() // its old number
			ids = append(ids, e.string())
		}
	})
	defer c.forget(manager)
	if err := c.bindTo(manager, windowManager, windowVersion); err != nil {
		return nil, err
	}
	if err := c.Roundtrip(ctx); err != nil {
		return nil, fmt.Errorf("list windows: %w", err)
	}

	known := slices.Clone(ids) // more may come while asking about these
	windows := make([]Window, len(known))
	for i, id := range known {
		w := &windows[i]
		object := c.newID()
		c.handle(object, func(opcode uint16, e *event) {
			switch opcode {
			case 1: // app_id_changed
				w.App = e.string()
			case 2: // state_changed
				state := e.uint()
				w.Active, w.Hidden = state&stateActive != 0, state&(stateMinimized|stateSkipTaskbar) != 0
			}
		})
		defer c.forget(object)
		if err := c.send(manager, 2, object, id); err != nil { // get_window_by_uuid
			return nil, err
		}
	}
	stack := c.newID()
	c.handle(stack, func(opcode uint16, e *event) {
		if opcode == 0 { // window, from the bottom to the top
			order = append(order, e.string())
		}
	})
	defer c.forget(stack)
	if err := c.send(manager, 3, stack); err != nil { // get_stacking_order
		return nil, err
	}
	if err := c.Roundtrip(ctx); err != nil {
		return nil, fmt.Errorf("list windows: %w", err)
	}
	var sorted []Window
	for _, id := range slices.Backward(order) {
		if i := slices.Index(known, id); i >= 0 && windows[i].App != "" {
			sorted = append(sorted, windows[i])
		}
	}
	return sorted, nil
}
