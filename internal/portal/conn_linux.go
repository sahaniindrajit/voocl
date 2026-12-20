package portal

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"
	"sync"

	"github.com/godbus/dbus/v5"
)

const (
	service = "org.freedesktop.portal.Desktop"
	object  = dbus.ObjectPath("/org/freedesktop/portal/desktop")

	// queueSize is how many signals may wait for the app.
	queueSize = 64
)

// Errors of requests.
var (
	// ErrDenied means that the user said no.
	ErrDenied = errors.New("the user didn't allow it")
	// ErrClosed means that the desktop ended the connection.
	ErrClosed = errors.New("the desktop ended the connection")
	// ErrFailed means that the desktop couldn't do what was asked, without
	// asking the user. KDE does that when it can't share the screen.
	ErrFailed = errors.New("the desktop couldn't do it")
)

// IsMissing reports whether err means that the desktop doesn't have what was
// asked for, or not for this app, or can't do it.
func IsMissing(err error) bool {
	var failure dbus.Error
	return errors.Is(err, ErrFailed) || errors.As(err, &failure) && slices.Contains([]string{
		"org.freedesktop.DBus.Error.UnknownMethod", "org.freedesktop.DBus.Error.UnknownInterface", "org.freedesktop.DBus.Error.ServiceUnknown",
		"org.freedesktop.portal.Error.NotAllowed", // it doesn't know the app, so it can't ask about it
	}, failure.Name)
}

type options map[string]dbus.Variant

// response is the answer to a request, which can take until the user has
// decided.
type response struct {
	code    uint32
	results options
}

// Conn is a connection to the portals. It's safe for concurrent use.
type Conn struct {
	bus    *dbus.Conn
	portal dbus.BusObject
	log    *slog.Logger
	// closed is closed when no more signals arrive.
	closed chan struct{}

	mu       sync.Mutex
	tokens   int
	requests map[dbus.ObjectPath]chan response
	sessions map[dbus.ObjectPath]*session
}

// session is what the desktop has agreed to. It lasts until either side ends
// it.
type session struct {
	path dbus.ObjectPath
	// signals are the ones about this session. It's closed at the end.
	signals chan *dbus.Signal
}

// Connect connects to the portals as the app with the given ID. The desktop
// finds the app's name and icon by it, and remembers what the user allowed.
func Connect(ctx context.Context, appID string, log *slog.Logger) (*Conn, error) {
	// Presses and releases have to arrive in order.
	bus, err := dbus.ConnectSessionBus(dbus.WithSignalHandler(dbus.NewSequentialSignalHandler()))
	if err != nil {
		return nil, fmt.Errorf("connect to the desktop: %w", err)
	}
	c := &Conn{
		bus: bus, portal: bus.Object(service, object), log: log, closed: make(chan struct{}),
		requests: map[dbus.ObjectPath]chan response{}, sessions: map[dbus.ObjectPath]*session{},
	}
	signals := make(chan *dbus.Signal, queueSize)
	bus.Signal(signals)
	go c.dispatch(signals)
	for _, match := range [][]dbus.MatchOption{
		{dbus.WithMatchSender(service), dbus.WithMatchPathNamespace(object)},
		{dbus.WithMatchInterface("org.freedesktop.DBus"), dbus.WithMatchMember("NameOwnerChanged"), dbus.WithMatchArg(0, service)},
	} {
		if err := bus.AddMatchSignalContext(ctx, match...); err != nil {
			c.Close()
			return nil, fmt.Errorf("listen to the desktop: %w", err)
		}
	}
	// This starts the portals if they don't run. Older ones can't do it and
	// guess the app from how it was started.
	if err := c.portal.CallWithContext(ctx, "org.freedesktop.host.portal.Registry.Register", 0, appID, options{}).Err; err != nil {
		log.Info("the desktop doesn't take the app's ID", "error", err)
	}
	return c, nil
}

// Close ends the connection and everything the desktop agreed to.
func (c *Conn) Close() {
	if err := c.bus.Close(); err != nil {
		c.log.Warn("disconnect from the desktop", "error", err)
	}
	<-c.closed
}

// dispatch passes signals on until the connection ends.
func (c *Conn) dispatch(signals <-chan *dbus.Signal) {
	defer close(c.closed)
	for s := range signals {
		c.handle(s)
	}
	c.endSessions()
}

func (c *Conn) handle(s *dbus.Signal) {
	switch s.Name {
	case "org.freedesktop.portal.Request.Response":
		var r response
		if err := dbus.Store(s.Body, &r.code, &r.results); err != nil {
			c.log.Warn("read an answer of the desktop", "error", err)
			return
		}
		c.mu.Lock()
		if answer, ok := c.requests[s.Path]; ok {
			answer <- r // it has room for one, and there is only one
			delete(c.requests, s.Path)
		}
		c.mu.Unlock()
	case "org.freedesktop.portal.Session.Closed":
		c.end(s.Path)
	case "org.freedesktop.DBus.NameOwnerChanged": // the portals crashed or were restarted
		c.endSessions()
	default:
		if len(s.Body) == 0 {
			return
		}
		if path, ok := s.Body[0].(dbus.ObjectPath); ok {
			c.pass(path, s)
		}
	}
}

// pass gives a signal to its session.
func (c *Conn) pass(path dbus.ObjectPath, s *dbus.Signal) {
	c.mu.Lock()
	defer c.mu.Unlock()
	session, ok := c.sessions[path]
	if !ok {
		return
	}
	select {
	case session.signals <- s:
	default:
		c.log.Warn("dropped a signal of the desktop", "name", s.Name)
	}
}

func (c *Conn) end(path dbus.ObjectPath) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if s, ok := c.sessions[path]; ok {
		close(s.signals)
		delete(c.sessions, path)
	}
}

func (c *Conn) endSessions() {
	c.mu.Lock()
	defer c.mu.Unlock()
	for path, s := range c.sessions {
		close(s.signals)
		delete(c.sessions, path)
	}
}

// newPath returns a name for a request or session and the path it will have.
func (c *Conn) newPath(kind string) (token string, path dbus.ObjectPath) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.tokens++
	token = fmt.Sprintf("voocl%d", c.tokens)
	sender := strings.ReplaceAll(strings.TrimPrefix(c.bus.Names()[0], ":"), ".", "_")
	return token, dbus.ObjectPath(fmt.Sprintf("%s/%s/%s/%s", object, kind, sender, token))
}

// request calls a method that answers later, after args and with opts as its
// last argument.
func (c *Conn) request(ctx context.Context, method string, opts options, args ...any) (options, error) {
	token, path := c.newPath("request")
	opts["handle_token"] = dbus.MakeVariant(token)
	answer := make(chan response, 1)
	c.mu.Lock()
	c.requests[path] = answer
	c.mu.Unlock()
	defer func() {
		c.mu.Lock()
		delete(c.requests, path)
		c.mu.Unlock()
	}()

	if err := c.portal.CallWithContext(ctx, method, 0, append(args, opts)...).Err; err != nil {
		if ctx.Err() != nil {
			c.takeBack(path)
		}
		return nil, fmt.Errorf("ask the desktop: %w", err)
	}
	select {
	case r := <-answer:
		switch r.code {
		case 0:
			return r.results, nil
		case 1:
			return nil, ErrDenied
		}
		return nil, fmt.Errorf("%w: %s", ErrFailed, method)
	case <-c.closed:
		return nil, ErrClosed
	case <-ctx.Done():
		c.takeBack(path)
		return nil, ctx.Err()
	}
}

// takeBack withdraws a question to the user.
func (c *Conn) takeBack(request dbus.ObjectPath) {
	c.bus.Object(service, request).Go("org.freedesktop.portal.Request.Close", dbus.FlagNoReplyExpected, nil)
}

// newSession starts a session of a portal.
func (c *Conn) newSession(ctx context.Context, portal string) (*session, error) {
	token, path := c.newPath("session")
	s := &session{path: path, signals: make(chan *dbus.Signal, queueSize)}
	c.mu.Lock()
	c.sessions[path] = s
	c.mu.Unlock()
	if _, err := c.request(ctx, portal+".CreateSession", options{"session_handle_token": dbus.MakeVariant(token)}); err != nil {
		c.end(path)
		return nil, err
	}
	return s, nil
}

// closeSession ends a session from this side.
func (c *Conn) closeSession(s *session) {
	c.bus.Object(service, s.path).Go("org.freedesktop.portal.Session.Close", dbus.FlagNoReplyExpected, nil)
	c.end(s.path)
}
