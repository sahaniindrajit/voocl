package portal

import (
	"context"
	"fmt"

	"github.com/godbus/dbus/v5"
)

const shortcutsPortal = "org.freedesktop.portal.GlobalShortcuts"

// Shortcut is something the user can do from any app.
type Shortcut struct {
	ID string
	// Description tells the user what it does.
	Description string
	// Trigger is the shortcut Voocl suggests, such as "CTRL+ALT+space". The
	// user decides.
	Trigger string
}

// ShortcutEvent is something that happened to a shortcut.
type ShortcutEvent struct {
	ID      string
	Pressed bool // or released
	// Triggers is set if the user changed shortcuts. Nothing was pressed then.
	Triggers map[string]string
}

// Shortcuts are the shortcuts the user agreed to.
type Shortcuts struct {
	conn    *Conn
	session *session
	events  chan ShortcutEvent
	// triggers are the shortcuts by ID, the way the desktop describes them.
	triggers     map[string]string
	configurable bool
}

// BindShortcuts asks for shortcuts. The desktop asks the user about the ones
// it doesn't know yet.
func (c *Conn) BindShortcuts(ctx context.Context, shortcuts []Shortcut) (*Shortcuts, error) {
	session, err := c.newSession(ctx, shortcutsPortal)
	if err != nil {
		return nil, err
	}
	type entry struct {
		ID      string
		Options options
	}
	list := make([]entry, 0, len(shortcuts))
	for _, s := range shortcuts {
		opts := options{"description": dbus.MakeVariant(s.Description)}
		if s.Trigger != "" {
			opts["preferred_trigger"] = dbus.MakeVariant(s.Trigger)
		}
		list = append(list, entry{s.ID, opts})
	}
	results, err := c.request(ctx, shortcutsPortal+".BindShortcuts", options{}, session.path, list, "")
	if err != nil {
		c.closeSession(session)
		return nil, err
	}
	s := &Shortcuts{conn: c, session: session, events: make(chan ShortcutEvent)}
	if bound, ok := results["shortcuts"]; ok {
		if s.triggers, err = triggersOf(bound.Value()); err != nil {
			c.closeSession(session)
			return nil, err
		}
	}
	if version, err := c.portal.GetProperty(shortcutsPortal + ".version"); err == nil {
		v, _ := version.Value().(uint32)
		s.configurable = v >= 2
	}
	go s.read()
	return s, nil
}

// Triggers returns the shortcuts by ID, the way the desktop describes them.
// One without a trigger can't be pressed.
func (s *Shortcuts) Triggers() map[string]string { return s.triggers }

// Events returns what happens. Someone has to read it until it's closed, which
// happens when the desktop ends the session or after Close.
func (s *Shortcuts) Events() <-chan ShortcutEvent { return s.events }

// Configurable reports whether Configure works. Older desktops don't have it.
func (s *Shortcuts) Configurable() bool { return s.configurable }

// Configure lets the user change the shortcuts in the desktop's settings.
func (s *Shortcuts) Configure(ctx context.Context) error {
	if err := s.conn.portal.CallWithContext(ctx, shortcutsPortal+".ConfigureShortcuts", 0, s.session.path, "", options{}).Err; err != nil {
		return fmt.Errorf("open the desktop's shortcuts: %w", err)
	}
	return nil
}

// Close gives the shortcuts back.
func (s *Shortcuts) Close() { s.conn.closeSession(s.session) }

func (s *Shortcuts) read() {
	defer close(s.events)
	for signal := range s.session.signals {
		switch signal.Name {
		case shortcutsPortal + ".Activated", shortcutsPortal + ".Deactivated":
			if len(signal.Body) < 2 {
				continue
			}
			if id, ok := signal.Body[1].(string); ok {
				s.events <- ShortcutEvent{ID: id, Pressed: signal.Name == shortcutsPortal+".Activated"}
			}
		case shortcutsPortal + ".ShortcutsChanged":
			if len(signal.Body) < 2 {
				continue
			}
			triggers, err := triggersOf(signal.Body[1])
			if err != nil {
				s.conn.log.Warn("read the changed shortcuts", "error", err)
				continue
			}
			s.events <- ShortcutEvent{Triggers: triggers}
		}
	}
}

// triggersOf reads a list of shortcuts, which has the type a(sa{sv}).
func triggersOf(value any) (map[string]string, error) {
	var list []struct {
		ID      string
		Options options
	}
	if err := dbus.Store([]any{value}, &list); err != nil {
		return nil, fmt.Errorf("read the shortcuts of the desktop: %w", err)
	}
	triggers := map[string]string{}
	for _, s := range list {
		trigger := ""
		if v, ok := s.Options["trigger_description"]; ok {
			trigger, _ = v.Value().(string) // anything else means there is none
		}
		triggers[s.ID] = trigger
	}
	return triggers, nil
}
