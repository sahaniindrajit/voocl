package portal

import (
	"context"
	"fmt"
	"slices"

	"github.com/godbus/dbus/v5"
)

const (
	remotePortal = "org.freedesktop.portal.RemoteDesktop"

	deviceKeyboard = uint32(1)
	untilRevoked   = uint32(2)
)

// Keyboard presses keys in other apps.
type Keyboard struct {
	conn    *Conn
	session *session
	ended   chan struct{}
}

// Keyboard asks for permission to press keys. With the token of the last time
// the desktop doesn't have to ask the user again. It returns the token for the
// next time, or "" if it will ask.
func (c *Conn) Keyboard(ctx context.Context, token string) (*Keyboard, string, error) {
	session, err := c.newSession(ctx, remotePortal)
	if err != nil {
		return nil, "", err
	}
	opts := options{"types": dbus.MakeVariant(deviceKeyboard), "persist_mode": dbus.MakeVariant(untilRevoked)}
	if token != "" {
		opts["restore_token"] = dbus.MakeVariant(token)
	}
	if _, err := c.request(ctx, remotePortal+".SelectDevices", opts, session.path); err != nil {
		c.closeSession(session)
		return nil, "", err
	}
	results, err := c.request(ctx, remotePortal+".Start", options{}, session.path, "")
	if err != nil {
		c.closeSession(session)
		return nil, "", err
	}
	if devices, ok := results["devices"].Value().(uint32); !ok || devices&deviceKeyboard == 0 {
		c.closeSession(session)
		return nil, "", ErrDenied
	}
	next, _ := results["restore_token"].Value().(string) // without one, the desktop asks again
	k := &Keyboard{c, session, make(chan struct{})}
	go func() {
		defer close(k.ended)
		for range session.signals { // nothing that matters here
		}
	}()
	return k, next, nil
}

// Press presses keys together and releases them, in the reverse order. Codes
// are the ones of the Linux kernel.
func (k *Keyboard) Press(ctx context.Context, codes ...int32) error {
	for i, code := range codes {
		if err := k.send(ctx, code, true); err != nil {
			for _, held := range slices.Backward(codes[:i]) {
				_ = k.send(ctx, held, false) // the first error says what's wrong
			}
			return err
		}
	}
	for _, code := range slices.Backward(codes) {
		if err := k.send(ctx, code, false); err != nil {
			return err
		}
	}
	return nil
}

func (k *Keyboard) send(ctx context.Context, code int32, down bool) error {
	state := uint32(0)
	if down {
		state = 1
	}
	if err := k.conn.portal.CallWithContext(ctx, remotePortal+".NotifyKeyboardKeycode", 0, k.session.path, options{}, code, state).Err; err != nil {
		return fmt.Errorf("press a key: %w", err)
	}
	return nil
}

// Ended is closed when the desktop or the user took the permission back.
func (k *Keyboard) Ended() <-chan struct{} { return k.ended }

// Close gives the permission back until the next time.
func (k *Keyboard) Close() { k.conn.closeSession(k.session) }
