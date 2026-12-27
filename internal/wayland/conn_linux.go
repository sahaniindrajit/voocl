package wayland

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"os"
	"path/filepath"
	"sync"
	"syscall"
)

// Errors of Connect and Conn.
var (
	ErrNoDisplay   = errors.New("no Wayland display")
	ErrClosed      = errors.New("the connection to the Wayland display has ended")
	ErrUnsupported = errors.New("the Wayland display doesn't offer this")
)

// order is how numbers are written: the computer's own way.
var order = binary.NativeEndian

const (
	displayID = 1
	// maxFDs is the most files that come with one read.
	maxFDs = 28
)

// Conn is a connection to the Wayland display.
type Conn struct {
	sock *net.UnixConn
	log  *slog.Logger
	done chan struct{} // closed when the connection has ended

	write  sync.Mutex // held while a request is sent
	nextID uint32     // guarded by write

	mu       sync.Mutex
	handlers map[uint32]handler
	fds      []*os.File // received with events, not taken yet
	globals  map[string]global
	registry uint32
	err      error // why the connection ended
}

// handler receives the events of one object.
type handler func(opcode uint16, e *event)

type global struct{ name, version uint32 }

// Connect connects to the display that WAYLAND_DISPLAY names.
func Connect(ctx context.Context, log *slog.Logger) (*Conn, error) {
	name := os.Getenv("WAYLAND_DISPLAY")
	if name == "" {
		return nil, ErrNoDisplay
	}
	if !filepath.IsAbs(name) {
		dir := os.Getenv("XDG_RUNTIME_DIR")
		if dir == "" {
			return nil, ErrNoDisplay
		}
		name = filepath.Join(dir, name)
	}
	var d net.Dialer
	sock, err := d.DialContext(ctx, "unix", name)
	if err != nil {
		return nil, fmt.Errorf("connect to the Wayland display: %w", err)
	}
	c := &Conn{
		sock: sock.(*net.UnixConn), log: log, done: make(chan struct{}), //nolint:forcetypeassert // a unix address gives a UnixConn
		nextID: displayID + 1, handlers: map[uint32]handler{}, globals: map[string]global{},
	}
	c.handlers[displayID] = c.displayEvent
	c.registry = c.newID()
	c.handle(c.registry, c.registryEvent)
	go c.read()
	if err := c.send(displayID, 1, c.registry); err != nil { // get_registry
		c.Close()
		return nil, err
	}
	if err := c.Roundtrip(ctx); err != nil {
		c.Close()
		return nil, err
	}
	return c, nil
}

// Close ends the connection.
func (c *Conn) Close() {
	_ = c.sock.Close() // the reader ends with an error, which is expected
	<-c.done
}

// Done is closed when the connection has ended.
func (c *Conn) Done() <-chan struct{} { return c.done }

// Roundtrip waits until the display has handled every request sent so far.
func (c *Conn) Roundtrip(ctx context.Context) error {
	answered := make(chan struct{})
	callback := c.newID()
	c.handle(callback, func(uint16, *event) {
		c.forget(callback)
		close(answered)
	})
	if err := c.send(displayID, 0, callback); err != nil { // sync
		return err
	}
	select {
	case <-answered:
		return nil
	case <-c.done:
		return c.cause()
	case <-ctx.Done():
		return ctx.Err()
	}
}

// bind makes a global object usable, in the newest version both know.
func (c *Conn) bind(iface string, newest uint32) (id, version uint32, err error) {
	c.mu.Lock()
	g, ok := c.globals[iface]
	c.mu.Unlock()
	if !ok {
		return 0, 0, fmt.Errorf("%w: %s", ErrUnsupported, iface)
	}
	version = min(g.version, newest)
	id = c.newID()
	return id, version, c.bindTo(id, iface, version)
}

// bindTo is bind for objects that send events right away: their handler is
// already there.
func (c *Conn) bindTo(id uint32, iface string, version uint32) error {
	c.mu.Lock()
	g, ok := c.globals[iface]
	c.mu.Unlock()
	if !ok {
		return fmt.Errorf("%w: %s", ErrUnsupported, iface)
	}
	return c.send(c.registry, 0, g.name, iface, version, id)
}

// has reports whether the display offers a global object, and in which version.
func (c *Conn) has(iface string) (version uint32, ok bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	g, ok := c.globals[iface]
	return g.version, ok
}

func (c *Conn) registryEvent(opcode uint16, e *event) {
	c.mu.Lock()
	defer c.mu.Unlock()
	switch opcode {
	case 0: // global
		name, iface, version := e.uint(), e.string(), e.uint()
		c.globals[iface] = global{name, version}
	case 1: // global_remove
		name := e.uint()
		for iface, g := range c.globals {
			if g.name == name {
				delete(c.globals, iface)
			}
		}
	}
}

func (c *Conn) displayEvent(opcode uint16, e *event) {
	switch opcode {
	case 0: // error: a mistake of ours, which ends the connection
		object, code, message := e.uint(), e.uint(), e.string()
		c.fail(fmt.Errorf("the Wayland display reports error %d on object %d: %s", code, object, message))
		_ = c.sock.Close() // ends the reader
	case 1: // delete_id: the display is done with an object
		c.forget(e.uint())
	}
}

func (c *Conn) newID() uint32 {
	c.write.Lock()
	defer c.write.Unlock()
	id := c.nextID
	c.nextID++
	return id
}

func (c *Conn) handle(id uint32, h handler) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.handlers[id] = h
}

func (c *Conn) forget(id uint32) {
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.handlers, id)
}

func (c *Conn) fail(err error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.err == nil {
		c.err = err
	}
}

func (c *Conn) cause() error {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.err != nil {
		return fmt.Errorf("%w: %w", ErrClosed, c.err)
	}
	return ErrClosed
}

// read handles events until the connection ends.
func (c *Conn) read() {
	defer close(c.done)
	defer c.closeFiles()
	var pending []byte
	buf := make([]byte, 1<<16)
	oob := make([]byte, syscall.CmsgSpace(maxFDs*4))
	for {
		n, oobn, _, _, err := c.sock.ReadMsgUnix(buf, oob)
		n, oobn = max(n, 0), max(oobn, 0) // they're -1 after some errors
		c.keepFiles(oob[:oobn])
		pending = append(pending, buf[:n]...)
		for len(pending) >= 8 {
			size := int(order.Uint32(pending[4:]) >> 16)
			if size < 8 || size%4 != 0 {
				c.fail(fmt.Errorf("a Wayland message has the wrong size %d", size))
				return
			}
			if len(pending) < size {
				break
			}
			c.dispatch(order.Uint32(pending), uint16(order.Uint32(pending[4:])), pending[8:size])
			pending = pending[size:]
		}
		if err != nil {
			c.fail(err)
			return
		}
	}
}

func (c *Conn) dispatch(object uint32, opcode uint16, body []byte) {
	c.mu.Lock()
	h := c.handlers[object]
	c.mu.Unlock()
	if h == nil {
		return // an object that's gone
	}
	h(opcode, &event{data: body, conn: c})
}

func (c *Conn) keepFiles(oob []byte) {
	if len(oob) == 0 {
		return
	}
	msgs, err := syscall.ParseSocketControlMessage(oob)
	if err != nil {
		c.log.Warn("read files from the Wayland display", "err", err)
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, m := range msgs {
		fds, err := syscall.ParseUnixRights(&m)
		if err != nil {
			continue
		}
		for _, fd := range fds {
			_ = syscall.SetNonblock(fd, true) // so writes can have a deadline; without one they still work
			c.fds = append(c.fds, os.NewFile(uintptr(fd), "wayland"))
		}
	}
}

func (c *Conn) takeFile() *os.File {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.fds) == 0 {
		return nil
	}
	f := c.fds[0]
	c.fds = c.fds[1:]
	return f
}

func (c *Conn) closeFiles() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, f := range c.fds {
		_ = f.Close() // unused, nothing to report
	}
	c.fds = nil
}
