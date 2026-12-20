package x11test

import (
	"strings"
	"sync"
	"testing"

	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

// TextBox is a window with a text field that reacts to keys like an app, or
// like a terminal if Terminal is set.
type TextBox struct {
	*Window
	t        *testing.T
	keyboard *x11.Keyboard
	terminal bool

	mu       sync.Mutex
	text     string
	selected string
}

// OpenTextBox opens a text field that belongs to the program class.
func OpenTextBox(t *testing.T, class string, terminal bool) *TextBox {
	t.Helper()
	w := OpenWindow(t)
	name := strings.ToLower(class) + "\x00" + class + "\x00"
	err := xproto.ChangePropertyChecked(w.Conn.Conn, xproto.PropModeReplace, w.ID, xproto.AtomWmClass, xproto.AtomString, 8, uint32(len(name)), []byte(name)).Check()
	if err != nil {
		t.Fatal(err)
	}
	keyboard, err := w.Conn.Keyboard()
	if err != nil {
		t.Fatal(err)
	}
	b := &TextBox{Window: w, t: t, keyboard: keyboard, terminal: terminal}
	go func() {
		for e := range w.Events {
			switch e := e.(type) {
			case xproto.KeyPressEvent:
				b.key(b.keyboard.Syms(byte(e.Detail)), e.State)
			case xproto.SelectionNotifyEvent:
				b.insert(string(w.Conn.Property(w.ID, "TEXT_BOX")))
			case xproto.SelectionRequestEvent:
				b.handOver(e)
			}
		}
	}()
	return b
}

// Text returns what's in the field.
func (b *TextBox) Text() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.text
}

// SelectAll selects the text.
func (b *TextBox) SelectAll() {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.selected = b.text
}

func (b *TextBox) key(syms []xproto.Keysym, state uint16) {
	const ctrl, shift = xproto.ModMaskControl, xproto.ModMaskShift
	state &= ctrl | shift | xproto.ModMask1 | xproto.ModMask4
	switch {
	case len(syms) == 0:
	case syms[0] == 'v' && (state == ctrl && !b.terminal || state == ctrl|shift && b.terminal):
		b.paste("CLIPBOARD")
	case syms[0] == x11.SymInsert && state == shift && b.terminal:
		b.paste("PRIMARY")
	case syms[0] == x11.SymInsert && state == shift:
		b.paste("CLIPBOARD")
	case syms[0] == x11.SymInsert && state == ctrl:
		b.copy()
	case syms[0] == x11.SymReturn && state == 0:
		b.insert("\n")
	case syms[0] > ' ' && syms[0] < 0x7F && state&ctrl != 0:
		b.insert("^" + strings.ToUpper(string(rune(syms[0]))))
	}
}

func (b *TextBox) insert(text string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.selected != "" {
		b.text, b.selected = "", ""
	}
	b.text += text
}

func (b *TextBox) atom(name string) xproto.Atom {
	atom, err := b.Conn.Atom(name)
	if err != nil {
		b.t.Error(err)
	}
	return atom
}

func (b *TextBox) paste(selection string) {
	xproto.ConvertSelection(b.Conn.Conn, b.ID, b.atom(selection), b.atom("UTF8_STRING"), b.atom("TEXT_BOX"), 0)
}

func (b *TextBox) copy() {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.selected != "" {
		xproto.SetSelectionOwner(b.Conn.Conn, b.ID, b.atom("CLIPBOARD"), 0)
	}
}

func (b *TextBox) handOver(e xproto.SelectionRequestEvent) {
	b.mu.Lock()
	data := []byte(b.selected)
	b.mu.Unlock()
	reply := xproto.SelectionNotifyEvent{Requestor: e.Requestor, Selection: e.Selection, Target: e.Target}
	if e.Target == b.atom("UTF8_STRING") {
		reply.Property = e.Property
		xproto.ChangeProperty(b.Conn.Conn, xproto.PropModeReplace, e.Requestor, e.Property, e.Target, 8, uint32(len(data)), data)
	}
	xproto.SendEvent(b.Conn.Conn, false, e.Requestor, 0, string(reply.Bytes()))
}
