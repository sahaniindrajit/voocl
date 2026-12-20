package x11

import (
	"bufio"
	"bytes"
	"cmp"
	"context"
	"encoding/binary"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xfixes"
	"github.com/jezek/xgb/xproto"
)

const connectTimeout = 5 * time.Second

// ErrNoDisplay means that there's no X server.
var ErrNoDisplay = errors.New("no X server")

// Conn is a connection to the X server. It's safe for concurrent use.
type Conn struct {
	*xgb.Conn
	Screen *xproto.ScreenInfo
	Root   xproto.Window

	input byte // opcode of the input extension, 0 if it's missing

	atomsMu sync.Mutex
	atoms   map[string]xproto.Atom
}

//nolint:gochecknoinits // xgb is configured with package variables
func init() {
	// Everything worth knowing comes back as an error too.
	xgb.Logger = log.New(io.Discard, "", 0)
	xgb.NewEventFuncs[xproto.GeGeneric] = newRawEvent
	xgb.NewEventFuncs[ownerChanged] = xfixes.SelectionNotifyEventNew
}

// ownerChanged is the number that eventStream gives to the event that tells
// about a new owner of the clipboard. Servers number the events of extensions
// as they like. xgb's way to deal with that is writing to a map that all other
// connections read at the same time, which can end the process. So extensions
// are enabled here and not with their Init functions.
const ownerChanged = 127

// extensions are what Voocl uses. All servers have the required ones.
var extensions = []struct {
	name     string
	required bool
}{{"XTEST", true}, {"XFIXES", true}, {"SHAPE", true}, {"RANDR", false}}

// Connect connects to the server in $DISPLAY.
func Connect(ctx context.Context) (*Conn, error) {
	address, number, err := parseDisplay(os.Getenv("DISPLAY"))
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, connectTimeout)
	defer cancel()
	socket, err := dial(ctx, address)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", ErrNoDisplay, err)
	}
	stream := &eventStream{Conn: socket, r: bufio.NewReader(socket)}
	var x *xgb.Conn
	if cookie := findCookie(number); cookie != "" {
		x, err = xgb.NewConnNetWithCookieHex(stream, cookie)
	} else {
		x, err = xgb.NewConnNet(stream)
	}
	if err != nil {
		return nil, errors.Join(fmt.Errorf("connect to the X server: %w", err), socket.Close())
	}
	c := &Conn{Conn: x, Screen: xproto.Setup(x).DefaultScreen(x), atoms: map[string]xproto.Atom{}}
	c.Root = c.Screen.Root
	if err := c.enableExtensions(stream); err != nil {
		c.Close()
		return nil, fmt.Errorf("connect to the X server: %w", err)
	}
	c.initInput()
	return c, nil
}

func (c *Conn) enableExtensions(stream *eventStream) error {
	for _, ext := range extensions {
		reply, err := xproto.QueryExtension(c.Conn, uint16(len(ext.name)), ext.name).Reply()
		if err != nil {
			return fmt.Errorf("look for %s: %w", ext.name, err)
		}
		if !reply.Present {
			if ext.required {
				return fmt.Errorf("it has no %s", ext.name)
			}
			continue
		}
		c.ExtLock.Lock()
		c.Extensions[ext.name] = reply.MajorOpcode
		c.ExtLock.Unlock()
		if ext.name == "XFIXES" {
			stream.ownerChanged.Store(uint32(reply.FirstEvent))
		}
	}
	return nil
}

// Events returns the server's events until the connection ends. The caller has
// to read all of them, also after Close.
func (c *Conn) Events() <-chan xgb.Event {
	events := make(chan xgb.Event)
	go func() {
		defer close(events)
		for {
			e, err := c.WaitForEvent()
			switch {
			case e != nil:
				events <- e
			case err == nil: // the connection is gone
				return
			}
			// An error belongs to a request that nobody waits for.
		}
	}()
	return events
}

// dial tries the abstract socket too, which is all that some sandboxes have.
func dial(ctx context.Context, path string) (net.Conn, error) {
	var d net.Dialer
	conn, err := d.DialContext(ctx, "unix", path)
	if err != nil {
		if abstract, abstractErr := d.DialContext(ctx, "unix", "@"+path); abstractErr == nil {
			return abstract, nil
		}
	}
	return conn, err
}

// parseDisplay returns the socket and number of a local display such as ":0"
// or ":0.0". Displays on other computers aren't supported: keys and the
// clipboard would be those of the other computer.
func parseDisplay(display string) (socket, number string, err error) {
	host, rest, ok := strings.Cut(display, ":")
	number, _, _ = strings.Cut(rest, ".")
	if !ok || number == "" || strings.Trim(number, "0123456789") != "" || host != "" && host != "unix" {
		return "", "", fmt.Errorf("%w: DISPLAY is %q", ErrNoDisplay, display)
	}
	return "/tmp/.X11-unix/X" + number, number, nil
}

// findCookie returns the password for a display in hexadecimal, or "" if none
// is needed.
func findCookie(number string) string {
	file := os.Getenv("XAUTHORITY")
	if file == "" {
		home, err := os.UserHomeDir()
		if err != nil {
			return ""
		}
		file = filepath.Join(home, ".Xauthority")
	}
	data, err := os.ReadFile(file) //nolint:gosec // the user's own file
	if err != nil {
		return ""
	}
	host, err := os.Hostname()
	if err != nil {
		host = ""
	}
	return parseAuthority(data, host, number)
}

// parseAuthority finds the cookie of a local display in an Xauthority file: a
// list of entries with a family and four strings. An entry with this
// computer's name is better than one with another name, which is left over from
// before the computer was renamed.
func parseAuthority(data []byte, host, number string) string {
	const local, wild = 256, 65535
	r := bytes.NewReader(data)
	var exact, other string
	for {
		var family uint16
		if binary.Read(r, binary.BigEndian, &family) != nil {
			return cmp.Or(exact, other)
		}
		var fields [4][]byte // address, display, name, cookie
		for i := range fields {
			var n uint16
			if binary.Read(r, binary.BigEndian, &n) != nil {
				return cmp.Or(exact, other)
			}
			fields[i] = make([]byte, n)
			if _, err := io.ReadFull(r, fields[i]); err != nil {
				return cmp.Or(exact, other)
			}
		}
		display := string(fields[1])
		if string(fields[2]) != "MIT-MAGIC-COOKIE-1" || display != "" && display != number || family != local && family != wild {
			continue
		}
		cookie := hex.EncodeToString(fields[3])
		if family == wild || string(fields[0]) == host {
			exact = cmp.Or(exact, cookie)
		} else {
			other = cmp.Or(other, cookie)
		}
	}
}

// eventStream makes the server's messages digestible for xgb. It shortens the
// events of the input extension to the 32 bytes that all other events have:
// what's cut off is about pointer movements. And it gives events and errors of
// extensions numbers that xgb knows.
type eventStream struct {
	net.Conn
	ownerChanged atomic.Uint32 // the server's number for it, 0 if not known yet

	r       *bufio.Reader
	started bool   // the server's greeting is over
	header  []byte // not delivered yet
	rest    int64  // bytes after the header that are delivered as they are
}

// Read implements net.Conn.
func (s *eventStream) Read(p []byte) (int, error) {
	if len(s.header) == 0 && s.rest == 0 {
		if err := s.next(); err != nil {
			return 0, err
		}
	}
	if len(s.header) > 0 {
		n := copy(p, s.header)
		s.header = s.header[n:]
		return n, nil
	}
	n, err := s.r.Read(p[:min(int64(len(p)), s.rest)])
	s.rest -= int64(n)
	return n, err
}

// next reads the header of a message.
func (s *eventStream) next() error {
	size := 32
	if !s.started {
		size = 8
	}
	header := make([]byte, size)
	if _, err := io.ReadFull(s.r, header); err != nil {
		return err
	}
	s.header = header
	const (
		failure, reply = 0, 1
		lastCoreError  = xproto.BadImplementation
		sent           = 0x80 // flag of events from other apps
	)
	switch {
	case !s.started:
		s.started = true
		s.rest = int64(xgb.Get16(header[6:])) * 4
	case header[0] == reply:
		s.rest = int64(xgb.Get32(header[4:])) * 4
	case header[0] == failure:
		// xgb never answers the request if it doesn't know the error.
		header[1] = min(header[1], lastCoreError)
	case uint32(header[0]&^sent) == s.ownerChanged.Load():
		header[0] = ownerChanged
	case header[0]&^sent == xproto.GeGeneric:
		if _, err := io.CopyN(io.Discard, s.r, int64(xgb.Get32(header[4:]))*4); err != nil {
			return err
		}
	}
	return nil
}
