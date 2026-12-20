// Package portaltest is a desktop with portals for tests, on a bus of its own.
package portaltest

import (
	"bufio"
	"fmt"
	"os/exec"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/godbus/dbus/v5"
	"github.com/godbus/dbus/v5/prop"
)

const (
	service         = "org.freedesktop.portal.Desktop"
	object          = dbus.ObjectPath("/org/freedesktop/portal/desktop")
	shortcutsPortal = "org.freedesktop.portal.GlobalShortcuts"
	remotePortal    = "org.freedesktop.portal.RemoteDesktop"
	deviceKeyboard  = uint32(1)
)

type options map[string]dbus.Variant

// limit is how long tests wait for something that should happen at once.
const limit = 10 * time.Second

// Desktop is the fake. Its exported fields must not change after Start.
type Desktop struct {
	// Answer is the code of every answer about what the user has to decide.
	// Silent leaves the question open.
	Answer uint32
	Silent bool
	// NoRegistry is an older desktop, NoShortcuts one without them, and
	// NoKeyboard one that doesn't let apps press keys.
	NoRegistry, NoShortcuts, NoKeyboard bool
	// Version is the version of the shortcuts.
	Version  uint32
	KeyError int32 // a key that can't be pressed
	// Forgetful makes the desktop ask every time.
	Forgetful bool
	// Broken fails to start keyboard sessions, like KDE when it can't share
	// the screen.
	Broken bool
	// OnKey presses the keys somewhere. Optional.
	OnKey func(code int32, down bool)

	t    *testing.T
	conn *dbus.Conn

	mu       sync.Mutex
	calls    []string
	sessions []dbus.ObjectPath
}

// Start starts a desktop that behaves like d. Programs find it like a real one
// until the test ends.
func Start(t *testing.T, d *Desktop) *Desktop {
	t.Helper()
	path, err := exec.LookPath("dbus-daemon")
	if err != nil {
		t.Skip("dbus-daemon isn't installed")
	}
	daemon := exec.CommandContext(t.Context(), path, "--session", "--nofork", "--nopidfile", "--print-address", "--address=unix:dir="+t.TempDir()) //nolint:gosec // the path is dbus-daemon's
	out, err := daemon.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := daemon.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		_ = daemon.Process.Kill() // it may have ended
		_ = daemon.Wait()         // always an error after Kill
	})
	address, err := bufio.NewReader(out).ReadString('\n')
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("DBUS_SESSION_BUS_ADDRESS", strings.TrimSpace(address))

	d.t = t
	d.start()
	return d
}

// start makes the portals available.
func (d *Desktop) start() {
	d.t.Helper()
	conn, err := dbus.ConnectSessionBus()
	if err != nil {
		d.t.Fatal(err)
	}
	d.t.Cleanup(func() { _ = conn.Close() }) // a test may have closed it
	d.conn = conn
	for name, methods := range map[string]any{
		"org.freedesktop.host.portal.Registry": registry{d},
		shortcutsPortal:                        shortcutsService{d},
		remotePortal:                           remoteService{d},
	} {
		if d.NoShortcuts && name == shortcutsPortal || d.NoKeyboard && name == remotePortal {
			continue
		}
		if err := conn.Export(methods, object, name); err != nil {
			d.t.Fatal(err)
		}
	}
	if _, err := prop.Export(conn, object, prop.Map{shortcutsPortal: {"version": {Value: d.Version}}}); err != nil {
		d.t.Fatal(err)
	}
	if _, err := conn.RequestName(service, dbus.NameFlagDoNotQueue); err != nil {
		d.t.Fatal(err)
	}
}

func (d *Desktop) record(format string, args ...any) {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.calls = append(d.calls, fmt.Sprintf(format, args...))
}

// Calls returns what the desktop was asked to do.
func (d *Desktop) Calls() []string {
	d.mu.Lock()
	defer d.mu.Unlock()
	return append([]string(nil), d.calls...)
}

// WaitFor waits until a call was made.
func (d *Desktop) WaitFor(call string) {
	d.t.Helper()
	for end := time.Now().Add(limit); time.Now().Before(end); time.Sleep(5 * time.Millisecond) {
		for _, c := range d.Calls() {
			if c == call {
				return
			}
		}
	}
	d.t.Fatalf("no call %q in %q", call, d.Calls())
}

func (d *Desktop) emit(path dbus.ObjectPath, name string, values ...any) {
	if err := d.conn.Emit(path, name, values...); err != nil {
		d.t.Errorf("emit %s: %v", name, err)
	}
}

// request answers a request, the way portals do: the method returns first.
func (d *Desktop) request(sender dbus.Sender, opts options, code uint32, results options) (dbus.ObjectPath, *dbus.Error) {
	token, _ := opts["handle_token"].Value().(string)
	path := dbus.ObjectPath(fmt.Sprintf("%s/request/%s/%s", object, clean(sender), token))
	if err := d.conn.Export(closer{d, "request"}, path, "org.freedesktop.portal.Request"); err != nil {
		return "", dbus.MakeFailedError(err)
	}
	if !d.Silent || code == 0 && results["session_handle"].Value() != nil {
		d.emit(path, "org.freedesktop.portal.Request.Response", code, results)
	} else {
		d.record("waiting")
	}
	return path, nil
}

func (d *Desktop) createSession(sender dbus.Sender, opts options) (dbus.ObjectPath, *dbus.Error) {
	token, _ := opts["session_handle_token"].Value().(string)
	path := dbus.ObjectPath(fmt.Sprintf("%s/session/%s/%s", object, clean(sender), token))
	if err := d.conn.Export(closer{d, "session"}, path, "org.freedesktop.portal.Session"); err != nil {
		return "", dbus.MakeFailedError(err)
	}
	d.mu.Lock()
	d.sessions = append(d.sessions, path)
	d.mu.Unlock()
	return d.request(sender, opts, 0, options{"session_handle": dbus.MakeVariant(string(path))})
}

// Press presses or releases a shortcut.
func (d *Desktop) Press(id string, down bool) {
	name := shortcutsPortal + ".Deactivated"
	if down {
		name = shortcutsPortal + ".Activated"
	}
	d.emit(object, name, d.session(), id, uint64(1), options{})
}

// PressElsewhere presses a shortcut of another app.
func (d *Desktop) PressElsewhere(id string) {
	d.emit(object, shortcutsPortal+".Activated", dbus.ObjectPath("/another/session"), id, uint64(1), options{})
}

// Change gives a shortcut another trigger, as if the user did it.
func (d *Desktop) Change(id, trigger string) {
	d.emit(object, shortcutsPortal+".ShortcutsChanged", d.session(), []shortcutEntry{{id, options{"trigger_description": dbus.MakeVariant(trigger)}}})
}

// EndSession ends the newest session from the desktop's side.
func (d *Desktop) EndSession() {
	d.emit(d.session(), "org.freedesktop.portal.Session.Closed", options{})
}

// Stop is a crash of the portals. Restart starts them again.
func (d *Desktop) Stop() { _ = d.conn.Close() }

// Restart starts the portals after Stop.
func (d *Desktop) Restart() { d.start() }

func (d *Desktop) session() dbus.ObjectPath {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.sessions[len(d.sessions)-1]
}

func clean(sender dbus.Sender) string {
	return strings.ReplaceAll(strings.TrimPrefix(string(sender), ":"), ".", "_")
}

type closer struct {
	d    *Desktop
	kind string
}

func (c closer) Close() *dbus.Error {
	c.d.record("close %s", c.kind)
	return nil
}

type registry struct{ d *Desktop }

func (r registry) Register(id string, _ options) *dbus.Error {
	if r.d.NoRegistry {
		return &dbus.ErrMsgUnknownMethod
	}
	r.d.record("register %s", id)
	return nil
}

type shortcutsService struct{ d *Desktop }

type shortcutEntry struct {
	ID      string
	Options options
}

func (s shortcutsService) CreateSession(opts options, sender dbus.Sender) (dbus.ObjectPath, *dbus.Error) {
	return s.d.createSession(sender, opts)
}

func (s shortcutsService) BindShortcuts(_ dbus.ObjectPath, list []shortcutEntry, _ string, opts options, sender dbus.Sender) (dbus.ObjectPath, *dbus.Error) {
	var bound []shortcutEntry
	for _, e := range list {
		s.d.record("bind %s: %v, %v", e.ID, e.Options["description"].Value(), e.Options["preferred_trigger"].Value())
		trigger, _ := e.Options["preferred_trigger"].Value().(string)
		if trigger != "" {
			trigger = "Press " + trigger
		}
		bound = append(bound, shortcutEntry{e.ID, options{"trigger_description": dbus.MakeVariant(trigger)}})
	}
	return s.d.request(sender, opts, s.d.Answer, options{"shortcuts": dbus.MakeVariant(bound)})
}

func (s shortcutsService) ConfigureShortcuts(_ dbus.ObjectPath, _ string, _ options) *dbus.Error {
	s.d.record("configure")
	return nil
}

type remoteService struct{ d *Desktop }

func (r remoteService) CreateSession(opts options, sender dbus.Sender) (dbus.ObjectPath, *dbus.Error) {
	if r.d.Broken {
		return r.d.request(sender, opts, 2, options{})
	}
	return r.d.createSession(sender, opts)
}

func (r remoteService) SelectDevices(_ dbus.ObjectPath, opts options, sender dbus.Sender) (dbus.ObjectPath, *dbus.Error) {
	r.d.record("select types %v, persist %v, token %v", opts["types"].Value(), opts["persist_mode"].Value(), opts["restore_token"].Value())
	return r.d.request(sender, opts, 0, options{"session_handle": dbus.MakeVariant("")})
}

func (r remoteService) Start(_ dbus.ObjectPath, _ string, opts options, sender dbus.Sender) (dbus.ObjectPath, *dbus.Error) {
	results := options{"devices": dbus.MakeVariant(deviceKeyboard)}
	if !r.d.Forgetful {
		results["restore_token"] = dbus.MakeVariant("next")
	}
	return r.d.request(sender, opts, r.d.Answer, results)
}

func (r remoteService) NotifyKeyboardKeycode(_ dbus.ObjectPath, _ options, code int32, state uint32) *dbus.Error {
	r.d.record("key %d %d", code, state)
	if code == r.d.KeyError && state == 1 {
		return dbus.MakeFailedError(fmt.Errorf("no key %d", code))
	}
	if r.d.OnKey != nil {
		r.d.OnKey(code, state == 1)
	}
	return nil
}
