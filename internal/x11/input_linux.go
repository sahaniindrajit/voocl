package x11

import (
	"errors"
	"fmt"
	"slices"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xproto"
	"github.com/jezek/xgb/xtest"
)

// Keysyms used in several places (keysymdef.h).
const (
	SymReturn   xproto.Keysym = 0xFF0D
	SymInsert   xproto.Keysym = 0xFF63
	SymShiftL   xproto.Keysym = 0xFFE1
	SymShiftR   xproto.Keysym = 0xFFE2
	SymControlL xproto.Keysym = 0xFFE3
	SymControlR xproto.Keysym = 0xFFE4
	SymAltL     xproto.Keysym = 0xFFE9
	SymAltR     xproto.Keysym = 0xFFEA
	SymSuperL   xproto.Keysym = 0xFFEB
	SymSuperR   xproto.Keysym = 0xFFEC
)

// The input extension, XInput 2. xgb has no code for it.
const (
	inputExtension   = "XInputExtension"
	inputSelect      = 46
	inputVersion     = 47
	allMasterDevices = 1

	rawKeyPress      = 13
	rawKeyRelease    = 14
	rawButtonPress   = 15
	rawButtonRelease = 16
)

// RawEvent is a key or mouse button that went down or up, no matter which app
// has the focus.
type RawEvent struct {
	Code   byte // keycode, or the button's number
	Button bool
	Down   bool
	ok     bool
}

func newRawEvent(buf []byte) xgb.Event {
	kind := xgb.Get16(buf[8:])
	return RawEvent{
		Code:   buf[16],
		Button: kind == rawButtonPress || kind == rawButtonRelease,
		Down:   kind == rawKeyPress || kind == rawButtonPress,
		ok:     kind >= rawKeyPress && kind <= rawButtonRelease,
	}
}

// Bytes implements xgb.Event. Raw events are never sent.
func (e RawEvent) Bytes() []byte { return nil }

// String implements xgb.Event.
func (e RawEvent) String() string {
	return fmt.Sprintf("RawEvent {Code: %d, Button: %v, Down: %v}", e.Code, e.Button, e.Down)
}

// initInput finds the input extension. Version 2.1 is the first one that
// reports keys while another app has grabbed the keyboard, such as a menu.
func (c *Conn) initInput() {
	ext, err := xproto.QueryExtension(c.Conn, uint16(len(inputExtension)), inputExtension).Reply()
	if err != nil || !ext.Present {
		return
	}
	buf := []byte{ext.MajorOpcode, inputVersion, 2, 0, 2, 0, 1, 0}
	cookie := c.NewCookie(true, true)
	c.NewRequest(buf, cookie)
	reply, err := cookie.Reply()
	if err == nil && (xgb.Get16(reply[8:]) > 2 || xgb.Get16(reply[8:]) == 2 && xgb.Get16(reply[10:]) >= 1) {
		c.input = ext.MajorOpcode
	}
}

// WatchInput makes the server send a RawEvent for every key, and for every
// mouse button if buttons is set.
func (c *Conn) WatchInput(buttons bool) error {
	if c.input == 0 {
		return errors.New("the X server has no XInput 2.1")
	}
	mask := uint32(1<<rawKeyPress | 1<<rawKeyRelease)
	if buttons {
		mask |= 1<<rawButtonPress | 1<<rawButtonRelease
	}
	const length = 20
	buf := make([]byte, length)
	buf[0], buf[1] = c.input, inputSelect
	xgb.Put16(buf[2:], length/4)
	xgb.Put32(buf[4:], uint32(c.Root))
	xgb.Put16(buf[8:], 1) // one device with one word of events
	xgb.Put16(buf[12:], allMasterDevices)
	xgb.Put16(buf[14:], 1)
	xgb.Put32(buf[16:], mask)
	cookie := c.NewCookie(true, false)
	c.NewRequest(buf, cookie)
	if err := cookie.Check(); err != nil {
		return fmt.Errorf("watch keys: %w", err)
	}
	return nil
}

// Valid reports whether e is about a key or button.
func (e RawEvent) Valid() bool { return e.ok }

// Keyboard says what the keys mean in the user's keyboard layout.
type Keyboard struct {
	first byte // keycode of the first key
	per   int  // keysyms for each key
	syms  []xproto.Keysym
}

// Keyboard reads the current layout.
func (c *Conn) Keyboard() (*Keyboard, error) {
	setup := xproto.Setup(c.Conn)
	count := byte(setup.MaxKeycode - setup.MinKeycode + 1)
	reply, err := xproto.GetKeyboardMapping(c.Conn, setup.MinKeycode, count).Reply()
	if err != nil {
		return nil, fmt.Errorf("read the keyboard layout: %w", err)
	}
	return &Keyboard{first: byte(setup.MinKeycode), per: int(reply.KeysymsPerKeycode), syms: reply.Keysyms}, nil
}

// Syms returns what a key can mean, the plain meaning first.
func (k *Keyboard) Syms(code byte) []xproto.Keysym {
	i := (int(code) - int(k.first)) * k.per
	if i < 0 || i+k.per > len(k.syms) {
		return nil
	}
	return k.syms[i : i+k.per]
}

// Codes returns all keycodes.
func (k *Keyboard) Codes() []byte {
	codes := make([]byte, 0, 256)
	for i := 0; i*k.per < len(k.syms); i++ {
		codes = append(codes, k.first+byte(i))
	}
	return codes
}

// Find returns the key that means sym. A key that means it without Shift is
// better.
func (k *Keyboard) Find(sym xproto.Keysym) (code byte, ok bool) {
	for column := range k.per {
		for _, code := range k.Codes() {
			if k.Syms(code)[column] == sym {
				return code, true
			}
		}
	}
	return 0, false
}

// Spare returns a key without any meaning.
func (k *Keyboard) Spare() (code byte, ok bool) {
	codes := k.Codes()
	slices.Reverse(codes) // real keys have low numbers
	for _, code := range codes {
		if !slices.ContainsFunc(k.Syms(code), func(s xproto.Keysym) bool { return s != 0 }) {
			return code, true
		}
	}
	return 0, false
}

// PressKeys presses keys in order and releases them in reverse.
func (c *Conn) PressKeys(codes ...byte) error {
	var errs []error
	for _, code := range codes {
		errs = append(errs, c.SendKey(code, true))
	}
	for _, code := range slices.Backward(codes) {
		errs = append(errs, c.SendKey(code, false))
	}
	return errors.Join(errs...)
}

// SendKey presses or releases one key.
func (c *Conn) SendKey(code byte, down bool) error {
	return c.fake(code, down, xproto.KeyPress, xproto.KeyRelease)
}

// SendButton presses or releases a mouse button.
func (c *Conn) SendButton(button byte, down bool) error {
	return c.fake(button, down, xproto.ButtonPress, xproto.ButtonRelease)
}

func (c *Conn) fake(detail byte, down bool, press, release byte) error {
	kind := release
	if down {
		kind = press
	}
	if err := xtest.FakeInputChecked(c.Conn, kind, detail, 0, 0, 0, 0, 0).Check(); err != nil {
		return fmt.Errorf("send input: %w", err)
	}
	return nil
}

// KeysDown reports which keys are held.
func (c *Conn) KeysDown() (func(code byte) bool, error) {
	reply, err := xproto.QueryKeymap(c.Conn).Reply()
	if err != nil {
		return nil, fmt.Errorf("read held keys: %w", err)
	}
	return func(code byte) bool { return reply.Keys[code/8]&(1<<(code%8)) != 0 }, nil
}
