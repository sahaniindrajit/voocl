package wayland

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"slices"
	"sync"
	"sync/atomic"
	"time"
)

// Selection is where copied data waits.
type Selection int

// The selections.
const (
	// Copied is the clipboard: what was copied.
	Copied Selection = iota
	// Selected is the primary selection: the text that's selected, which the
	// middle mouse button pastes.
	Selected
)

// Errors of Clipboard.
var (
	ErrNoFormat = errors.New("the clipboard has nothing in this format")
	ErrTooLarge = errors.New("the clipboard's contents are too large")
)

// answerWait is how long an app may take to hand over what it copied, or to
// take what Voocl copied.
const answerWait = time.Second

// The extensions for data control, the newest first. Their requests and events
// are the same.
var managers = []struct {
	name    string
	primary uint32 // the first version with the primary selection
}{{"ext_data_control_manager_v1", 1}, {"zwlr_data_control_manager_v1", 2}}

// Item is copied data in one format.
type Item struct {
	Format string // a MIME type, such as "text/plain;charset=utf-8"
	Data   []byte
}

// Clipboard reads and fills the desktop's clipboard and primary selection,
// without a window.
type Clipboard struct {
	conn    *Conn
	device  uint32
	manager uint32
	primary bool // the desktop has a primary selection
	changes atomic.Uint32

	mu      sync.Mutex
	formats map[uint32][]string // of the offers the desktop made
	current [2]uint32           // the offer for each selection, or 0
	own     [2]*source          // what Voocl copied, while it's there
}

// source is data that Voocl copied.
type source struct {
	id    uint32
	sel   Selection
	items []Item
	// destroyed is only used by the connection's reader.
	destroyed bool
}

// Clipboard starts using the clipboard. It's ErrUnsupported where the desktop
// has no data control (GNOME).
func (c *Conn) Clipboard(ctx context.Context) (*Clipboard, error) {
	b := &Clipboard{conn: c, formats: map[uint32][]string{}}
	var version uint32
	for _, m := range managers {
		if _, ok := c.has(m.name); !ok {
			continue
		}
		var err error
		if b.manager, version, err = c.bind(m.name, 2); err != nil {
			return nil, err
		}
		b.primary = version >= m.primary
		break
	}
	if b.manager == 0 {
		return nil, fmt.Errorf("%w: data control", ErrUnsupported)
	}
	seat, _, err := c.bind("wl_seat", 1)
	if err != nil {
		return nil, err
	}
	b.device = c.newID()
	c.handle(b.device, b.deviceEvent)
	if err := c.send(b.manager, 1, b.device, seat); err != nil { // get_data_device
		return nil, err
	}
	// The desktop tells what's on the clipboard right away.
	if err := c.Roundtrip(ctx); err != nil {
		return nil, err
	}
	return b, nil
}

// Changes counts how often the clipboard changed (not the selected text).
func (b *Clipboard) Changes() uint32 { return b.changes.Load() }

// HasPrimary reports whether the desktop has a primary selection.
func (b *Clipboard) HasPrimary() bool { return b.primary }

// Formats lists the formats of a selection's contents.
func (b *Clipboard) Formats(sel Selection) []string {
	b.mu.Lock()
	defer b.mu.Unlock()
	if own := b.own[sel]; own != nil {
		formats := make([]string, len(own.items))
		for i, item := range own.items {
			formats[i] = item.Format
		}
		return formats
	}
	return slices.Clone(b.formats[b.current[sel]])
}

// Own returns what Voocl copied to a selection, if it's still there.
func (b *Clipboard) Own(sel Selection) (items []Item, ok bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if own := b.own[sel]; own != nil {
		return own.items, true
	}
	return nil, false
}

// Read returns a selection's contents in one format, up to limit bytes.
func (b *Clipboard) Read(ctx context.Context, sel Selection, format string, limit int) ([]byte, error) {
	b.mu.Lock()
	if own := b.own[sel]; own != nil {
		b.mu.Unlock()
		for _, item := range own.items {
			if item.Format == format {
				return item.Data, nil
			}
		}
		return nil, ErrNoFormat
	}
	offer := b.current[sel]
	known := slices.Contains(b.formats[offer], format)
	b.mu.Unlock()
	if offer == 0 || !known {
		return nil, ErrNoFormat
	}
	r, w, err := os.Pipe()
	if err != nil {
		return nil, fmt.Errorf("read the clipboard: %w", err)
	}
	defer r.Close()                        // only read from, nothing to report
	err = b.conn.send(offer, 0, format, w) // receive
	_ = w.Close()                          // the app has its own copy now
	if err != nil {
		return nil, err
	}
	deadline := time.Now().Add(answerWait)
	if d, ok := ctx.Deadline(); ok && d.Before(deadline) {
		deadline = d
	}
	_ = r.SetReadDeadline(deadline) // pipes support it
	data, err := io.ReadAll(io.LimitReader(r, int64(limit)+1))
	switch {
	case err != nil:
		return nil, fmt.Errorf("read the clipboard: %w", err)
	case len(data) > limit:
		return nil, ErrTooLarge
	}
	return data, nil
}

// Offer makes Voocl's items the contents of a selection. No items empty it.
// It returns once the desktop has taken note, so apps that paste right away
// get them.
func (b *Clipboard) Offer(ctx context.Context, sel Selection, items []Item) error {
	set := uint16(0) // set_selection
	if sel == Selected {
		if !b.primary {
			return nil
		}
		set = 2 // set_primary_selection
	}
	if len(items) == 0 {
		b.mu.Lock()
		b.own[sel] = nil
		b.mu.Unlock()
		if err := b.conn.send(b.device, set, uint32(0)); err != nil {
			return err
		}
		return b.confirm(ctx)
	}
	s := &source{id: b.conn.newID(), sel: sel, items: items}
	b.conn.handle(s.id, func(opcode uint16, e *event) { b.sourceEvent(s, opcode, e) })
	if err := b.conn.send(b.manager, 0, s.id); err != nil { // create_data_source
		return err
	}
	for _, item := range items {
		if err := b.conn.send(s.id, 0, item.Format); err != nil { // offer
			return err
		}
	}
	b.mu.Lock()
	b.own[sel] = s
	b.mu.Unlock()
	if sel == Copied {
		b.changes.Add(1)
	}
	if err := b.conn.send(b.device, set, s.id); err != nil {
		return err
	}
	return b.confirm(ctx)
}

// confirm waits until the desktop has handled every request.
func (b *Clipboard) confirm(ctx context.Context) error {
	ctx, cancel := context.WithTimeout(ctx, answerWait)
	defer cancel()
	if err := b.conn.Roundtrip(ctx); err != nil {
		return fmt.Errorf("fill the clipboard: %w", err)
	}
	return nil
}

func (b *Clipboard) deviceEvent(opcode uint16, e *event) {
	switch opcode {
	case 0: // data_offer: the formats follow
		offer := e.uint()
		b.conn.handle(offer, func(opcode uint16, e *event) {
			if opcode == 0 { // offer
				format := e.string()
				b.mu.Lock()
				b.formats[offer] = append(b.formats[offer], format)
				b.mu.Unlock()
			}
		})
	case 1: // selection
		b.took(Copied, e.uint())
	case 3: // primary_selection
		b.took(Selected, e.uint())
	case 2: // finished: the seat is gone
		b.conn.log.Info("the desktop ended the clipboard")
	}
}

// took takes note of new contents of a selection.
func (b *Clipboard) took(sel Selection, offer uint32) {
	b.mu.Lock()
	old := b.current[sel]
	b.current[sel] = offer
	theirs := b.own[sel] == nil // otherwise it's Voocl's own, which was counted
	stale := old != 0 && old != offer && old != b.current[1-sel]
	if stale {
		delete(b.formats, old)
	}
	b.mu.Unlock()
	if theirs && sel == Copied {
		b.changes.Add(1)
	}
	if stale {
		b.conn.forget(old)
		_ = b.conn.send(old, 1) // destroy; if the connection ended, the offer is gone anyway
	}
}

func (b *Clipboard) sourceEvent(s *source, opcode uint16, e *event) {
	switch opcode {
	case 0: // send: an app wants the data
		format, f := e.string(), e.file()
		if f == nil {
			return
		}
		i := slices.IndexFunc(s.items, func(item Item) bool { return item.Format == format })
		go hand(f, s.items, i)
	case 1: // the source is canceled: something else was copied
		b.mu.Lock()
		replaced := b.own[s.sel] == s
		if replaced {
			b.own[s.sel] = nil
		}
		b.mu.Unlock()
		if replaced && s.sel == Copied {
			b.changes.Add(1)
		}
		// KWin 6.8 cancels a source twice. Destroying it twice is a mistake that
		// ends the connection, and with it all pasting and copying.
		if s.destroyed {
			return
		}
		s.destroyed = true
		// Events may still come until the display confirms, so the handler
		// stays until delete_id.
		_ = b.conn.send(s.id, 1) // destroy; if the connection ended, the source is gone anyway
	}
}

// hand writes an item to an app, and gives up on apps that don't read it.
func hand(f *os.File, items []Item, i int) {
	defer f.Close() // the app sees the end either way
	if i < 0 {
		return
	}
	_ = f.SetWriteDeadline(time.Now().Add(answerWait))
	_, _ = f.Write(items[i].Data) // the app may have stopped reading; nothing to do about it
}

// Close stops using the clipboard. What Voocl copied is gone, unless a
// clipboard manager took it.
func (b *Clipboard) Close() {
	_ = b.conn.send(b.device, 1)  // destroy
	_ = b.conn.send(b.manager, 2) // destroy
}
