// Package waylandtest is a Wayland desktop for tests. It has a seat and the
// data control extension, and nothing to show windows with.
package waylandtest

import (
	"encoding/binary"
	"errors"
	"io"
	"net"
	"os"
	"path/filepath"
	"slices"
	"sync"
	"syscall"
	"testing"
	"time"
)

var order = binary.NativeEndian

// Desktop is a Wayland desktop. Set its fields before Start.
type Desktop struct {
	// Manager is the data control extension it offers: "" for the newest,
	// "zwlr_data_control_manager_v1" or "none".
	Manager string
	// ManagerVersion is the version it offers. Older versions of the wlroots
	// extension have no primary selection.
	ManagerVersion uint32
	// CancelTwice tells an app twice that its source is canceled, like KWin
	// 6.8 does.
	CancelTwice bool
	// Windows are the open windows, from the bottom to the top. Nil is a desktop
	// that keeps them secret.
	Windows []Window
	// WindowVersion is the version of KDE's extension for windows. 0 is the one
	// of Plasma 6.8.
	WindowVersion uint32

	listener net.Listener
	mu       sync.Mutex
	clients  []*client
	sel      [2]*offered // clipboard, primary selection
}

// Window is an app's window. State has the flags of KDE's extension.
type Window struct {
	App, Title string
	State      uint32
}

// Item is copied data in one format.
type Item struct {
	Format, Data string
}

// offered is what's in a selection: from an app's source, or from the test.
type offered struct {
	owner   *client
	source  uint32
	formats []string
	data    map[string]string // only for the test's own
}

type client struct {
	d       *Desktop
	sock    *net.UnixConn
	write   sync.Mutex
	kinds   map[uint32]string   // object id: interface
	formats map[uint32][]string // of sources
	offers  map[uint32]*offered // what each offer stands for
	devices []uint32
	nextID  uint32 // for objects the desktop creates
	fds     []*os.File
}

// Start starts the desktop and points WAYLAND_DISPLAY and XDG_RUNTIME_DIR to
// it.
func Start(t *testing.T, d *Desktop) *Desktop {
	t.Helper()
	if d.Manager == "" {
		d.Manager = "ext_data_control_manager_v1"
	}
	if d.ManagerVersion == 0 {
		d.ManagerVersion = 1
		if d.Manager == "zwlr_data_control_manager_v1" {
			d.ManagerVersion = 2
		}
	}
	if d.WindowVersion == 0 {
		d.WindowVersion = 21
	}
	dir := t.TempDir()
	var lc net.ListenConfig
	l, err := lc.Listen(t.Context(), "unix", filepath.Join(dir, "wayland-test"))
	if err != nil {
		t.Fatal(err)
	}
	d.listener = l
	t.Setenv("XDG_RUNTIME_DIR", dir)
	t.Setenv("WAYLAND_DISPLAY", "wayland-test")
	go d.accept()
	t.Cleanup(d.Stop)
	return d
}

// Stop ends the desktop and every connection.
func (d *Desktop) Stop() {
	_ = d.listener.Close() // ends accept
	d.mu.Lock()
	defer d.mu.Unlock()
	for _, c := range d.clients {
		_ = c.sock.Close() // ends its reader
	}
}

// Copy puts items on the clipboard (sel 0) or the primary selection (1), like
// an app that copies them.
func (d *Desktop) Copy(sel int, items ...Item) {
	o := &offered{data: map[string]string{}}
	for _, i := range items {
		o.formats = append(o.formats, i.Format)
		o.data[i.Format] = i.Data
	}
	d.set(sel, o)
}

// Paste returns a selection's contents in a format, like an app that pastes.
func (d *Desktop) Paste(sel int, format string) (string, error) {
	d.mu.Lock()
	o := d.sel[sel]
	d.mu.Unlock()
	if o == nil || !slices.Contains(o.formats, format) {
		return "", errors.New("nothing in this format")
	}
	r, w, err := os.Pipe()
	if err != nil {
		return "", err
	}
	defer r.Close() // only read from, nothing to report
	d.fetch(o, format, w)
	_ = r.SetReadDeadline(time.Now().Add(5 * time.Second))
	data, err := io.ReadAll(r)
	return string(data), err
}

// Formats returns the formats of a selection's contents.
func (d *Desktop) Formats(sel int) []string {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.sel[sel] == nil {
		return nil
	}
	return slices.Clone(d.sel[sel].formats)
}

// fetch makes the owner write a format to w, and closes w.
func (d *Desktop) fetch(o *offered, format string, w *os.File) {
	if o.owner == nil {
		go func() {
			_, _ = w.WriteString(o.data[format])
			_ = w.Close()
		}()
		return
	}
	o.owner.send(o.source, 0, w, format) // send
	_ = w.Close()
}

func (d *Desktop) set(sel int, o *offered) {
	type target struct {
		c      *client
		device uint32
	}
	var targets []target
	d.mu.Lock()
	old := d.sel[sel]
	d.sel[sel] = o
	for _, c := range d.clients {
		for _, device := range c.devices {
			targets = append(targets, target{c, device})
		}
	}
	d.mu.Unlock()
	if old != nil && old.owner != nil && old != o {
		old.owner.send(old.source, 1, nil) // the source is canceled
		if d.CancelTwice {
			old.owner.send(old.source, 1, nil)
		}
	}
	for _, t := range targets {
		t.c.announce(t.device, sel, o)
	}
}

func (d *Desktop) accept() {
	for {
		sock, err := d.listener.Accept()
		if err != nil {
			return
		}
		c := &client{d: d, sock: sock.(*net.UnixConn), kinds: map[uint32]string{1: "wl_display"}, //nolint:forcetypeassert // a unix listener
			formats: map[uint32][]string{}, offers: map[uint32]*offered{}, nextID: 0xff000000}
		d.mu.Lock()
		d.clients = append(d.clients, c)
		d.mu.Unlock()
		go c.read()
	}
}

// announce tells a device what's in a selection.
func (c *client) announce(device uint32, sel int, o *offered) {
	if sel == 1 && c.d.ManagerVersion < 2 && c.d.Manager == "zwlr_data_control_manager_v1" {
		return
	}
	event := uint16(1) // selection
	if sel == 1 {
		event = 3 // primary_selection
	}
	if o == nil {
		c.send(device, event, nil, uint32(0))
		return
	}
	c.write.Lock()
	id := c.nextID
	c.nextID++
	c.write.Unlock()
	c.d.mu.Lock()
	c.kinds[id] = "offer"
	c.offers[id] = o
	c.d.mu.Unlock()
	c.send(device, 0, nil, id) // data_offer
	for _, f := range o.formats {
		c.send(id, 0, nil, f) // offer
	}
	c.send(device, event, nil, id)
}

func (c *client) read() {
	defer c.sock.Close() // the client sees the end
	var pending []byte
	buf, oob := make([]byte, 1<<16), make([]byte, syscall.CmsgSpace(28*4))
	for {
		n, oobn, _, _, err := c.sock.ReadMsgUnix(buf, oob)
		n, oobn = max(n, 0), max(oobn, 0)
		if msgs, perr := syscall.ParseSocketControlMessage(oob[:oobn]); perr == nil {
			for _, m := range msgs {
				fds, _ := syscall.ParseUnixRights(&m)
				for _, fd := range fds {
					c.fds = append(c.fds, os.NewFile(uintptr(fd), "fd"))
				}
			}
		}
		pending = append(pending, buf[:n]...)
		for len(pending) >= 8 {
			size := int(order.Uint32(pending[4:]) >> 16)
			if size < 8 || len(pending) < size {
				break
			}
			c.request(order.Uint32(pending), uint16(order.Uint32(pending[4:])), &args{data: pending[8:size]})
			pending = pending[size:]
		}
		if err != nil {
			return
		}
	}
}
