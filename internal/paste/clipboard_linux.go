package paste

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/xfixes"
	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

const (
	// maxSnapshot is the most that's kept of the user's clipboard.
	maxSnapshot = 128 << 20
	// saveBudget limits how long saving may delay a paste. Some apps convert
	// what was copied to dozens of formats, one by one.
	saveBudget = 300 * time.Millisecond
	// answerWait is how long the app that owns the clipboard may take for an
	// answer.
	answerWait = time.Second

	selClipboard = "CLIPBOARD"
	selPrimary   = "PRIMARY" // what's selected; the middle mouse button pastes it
	utf8Text     = "UTF8_STRING"
	textMime     = "text/plain;charset=utf-8"
	incremental  = "INCR"
	passwordHint = "x-kde-passwordManagerHint"
)

var (
	errNoFormat = errors.New("the clipboard has nothing in this format")
	errTooLarge = errors.New("the clipboard's contents are too large")
	errNoAnswer = errors.New("the app that owns the clipboard doesn't answer")
)

// item is the clipboard's contents in one format.
type item struct {
	format string // such as "UTF8_STRING" or "image/png"
	kind   xproto.Atom
	width  byte // bits of a unit: 8, 16 or 32
	data   []byte
}

// clipboard exchanges data with other apps. The X server stores nothing: the
// app that copied something owns the clipboard and sends it to everyone who
// asks. So what Voocl copies is there for as long as Voocl runs, or longer if
// the desktop has a clipboard manager.
type clipboard struct {
	conn    *x11.Conn
	window  xproto.Window
	inbox   xproto.Atom // the property other apps put their data in
	chunk   int         // the most that's sent at once
	log     *slog.Logger
	changes atomic.Uint32
	done    chan struct{} // closed when the connection has ended

	reading sync.Mutex // held during a read

	mu      sync.Mutex
	offers  map[string][]item // what Voocl owns: "CLIPBOARD", "PRIMARY"
	answers chan xgb.Event    // for the read in progress, or nil
	sending map[recipient]*parcel
}

// recipient is the property of another app's window that data goes to.
type recipient struct {
	window   xproto.Window
	property xproto.Atom
}

// parcel is data that's too large for one message. The recipient takes a piece
// and deletes it, then gets the next one.
type parcel struct {
	item
	rest    []byte
	started time.Time
}

func newClipboard(conn *x11.Conn, log *slog.Logger) (*clipboard, error) {
	c := &clipboard{
		conn: conn, log: log, done: make(chan struct{}),
		chunk:  min(int(xproto.Setup(conn.Conn).MaximumRequestLength)*4-64, 1<<17),
		offers: map[string][]item{}, sending: map[recipient]*parcel{},
	}
	var err error
	if c.inbox, err = conn.Atom("VOOCL_CLIPBOARD"); err != nil {
		return nil, err
	}
	if c.window, err = xproto.NewWindowId(conn.Conn); err != nil {
		return nil, fmt.Errorf("create clipboard window: %w", err)
	}
	// Never shown. It's the address for clipboard messages.
	err = xproto.CreateWindowChecked(conn.Conn, 0, c.window, conn.Root, 0, 0, 1, 1, 0, xproto.WindowClassInputOnly, 0,
		xproto.CwEventMask, []uint32{xproto.EventMaskPropertyChange}).Check()
	if err != nil {
		return nil, fmt.Errorf("create clipboard window: %w", err)
	}
	if err := c.watchOwner(); err != nil {
		return nil, fmt.Errorf("watch the clipboard: %w", err)
	}
	go c.run(conn.Events())
	return c, nil
}

// watchOwner makes the server report when something is copied.
func (c *clipboard) watchOwner() error {
	if _, err := xfixes.QueryVersion(c.conn.Conn, 5, 0).Reply(); err != nil {
		return err
	}
	selection, err := c.conn.Atom(selClipboard)
	if err != nil {
		return err
	}
	const all = xfixes.SelectionEventMaskSetSelectionOwner | xfixes.SelectionEventMaskSelectionWindowDestroy | xfixes.SelectionEventMaskSelectionClientClose
	return xfixes.SelectSelectionInputChecked(c.conn.Conn, c.window, selection, all).Check()
}

// run handles events until the connection ends.
func (c *clipboard) run(events <-chan xgb.Event) {
	defer close(c.done)
	for e := range events {
		switch e := e.(type) {
		case xfixes.SelectionNotifyEvent:
			if e.Owner != c.window { // our own changes are counted already
				c.changes.Add(1)
			}
		case xproto.SelectionRequestEvent:
			c.serve(e)
		case xproto.SelectionClearEvent:
			c.lost(e.Selection)
		case xproto.SelectionNotifyEvent:
			c.answer(e)
		case xproto.PropertyNotifyEvent:
			if e.Window == c.window {
				c.answer(e)
			} else if e.State == xproto.PropertyDelete {
				c.sendNext(recipient{e.Window, e.Atom})
			}
		}
	}
}

func (c *clipboard) answer(e xgb.Event) {
	c.mu.Lock()
	defer c.mu.Unlock()
	select {
	case c.answers <- e:
	default: // nobody waits for it
	}
}

// lost forgets what Voocl offered, unless it has copied something new since.
func (c *clipboard) lost(selection xproto.Atom) {
	owner, err := xproto.GetSelectionOwner(c.conn.Conn, selection).Reply()
	if err != nil || owner.Owner == c.window {
		return
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	delete(c.offers, c.conn.AtomName(selection))
}

// offer makes Voocl the owner of a selection, or empties it if there are no
// items.
func (c *clipboard) offer(selection string, items []item) error {
	atom, err := c.conn.Atom(selection)
	if err != nil {
		return err
	}
	owner := c.window
	c.mu.Lock()
	c.offers[selection] = items
	if len(items) == 0 {
		delete(c.offers, selection)
		owner = 0
	}
	c.mu.Unlock()
	if err := xproto.SetSelectionOwnerChecked(c.conn.Conn, owner, atom, 0).Check(); err != nil {
		return fmt.Errorf("take the clipboard: %w", err)
	}
	if selection == selClipboard {
		c.changes.Add(1)
	}
	return nil
}

// textItems returns text in all formats that apps ask for.
func (c *clipboard) textItems(text string, temporary bool) ([]item, error) {
	var items []item
	add := func(format, kind string, data []byte) error {
		atom, err := c.conn.Atom(kind)
		items = append(items, item{format, atom, 8, data})
		return err
	}
	latin1 := make([]byte, 0, len(text))
	for _, r := range text {
		if r > 0xFF {
			r = '?'
		}
		latin1 = append(latin1, byte(r))
	}
	err := errors.Join(add(utf8Text, utf8Text, []byte(text)), add(textMime, textMime, []byte(text)),
		add("text/plain", "text/plain", []byte(text)), add("TEXT", utf8Text, []byte(text)), add("STRING", "STRING", latin1))
	if temporary {
		// Clipboard managers don't keep what has this mark.
		err = errors.Join(err, add(passwordHint, passwordHint, []byte("secret")))
	}
	return items, err
}

// serve answers another app that wants what Voocl offers.
func (c *clipboard) serve(e xproto.SelectionRequestEvent) {
	to := recipient{e.Requestor, e.Property}
	if to.property == 0 { // very old apps
		to.property = e.Target
	}
	reply := xproto.SelectionNotifyEvent{Time: e.Time, Requestor: e.Requestor, Selection: e.Selection, Target: e.Target, Property: to.property}
	if err := c.put(to, c.conn.AtomName(e.Selection), c.conn.AtomName(e.Target)); err != nil {
		reply.Property = 0
		if !errors.Is(err, errNoFormat) {
			c.log.Warn("hand over the clipboard", "err", err)
		}
	}
	_ = xproto.SendEventChecked(c.conn.Conn, false, e.Requestor, 0, string(reply.Bytes())).Check() // fails only if the app is gone
}

func (c *clipboard) put(to recipient, selection, format string) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	items := c.offers[selection]
	if format == "TARGETS" {
		return c.putFormats(to, items)
	}
	i := slices.IndexFunc(items, func(i item) bool { return i.format == format })
	if i < 0 {
		return errNoFormat
	}
	if len(items[i].data) <= c.chunk {
		return c.write(to, items[i], items[i].data)
	}
	kind, err := c.conn.Atom(incremental)
	if err != nil {
		return err
	}
	err = xproto.ChangeWindowAttributesChecked(c.conn.Conn, to.window, xproto.CwEventMask, []uint32{xproto.EventMaskPropertyChange}).Check()
	if err != nil {
		return err
	}
	for r, p := range c.sending {
		if time.Since(p.started) > time.Minute { // the app went away
			delete(c.sending, r)
		}
	}
	c.sending[to] = &parcel{items[i], items[i].data, time.Now()}
	size := make([]byte, 4)
	xgb.Put32(size, uint32(len(items[i].data)))
	return c.write(to, item{kind: kind, width: 32}, size)
}

// putFormats answers the question which formats there are.
func (c *clipboard) putFormats(to recipient, items []item) error {
	names := []string{"TARGETS"}
	for _, i := range items {
		names = append(names, i.format)
	}
	data := make([]byte, 4*len(names))
	for i, name := range names {
		atom, err := c.conn.Atom(name)
		if err != nil {
			return err
		}
		xgb.Put32(data[4*i:], uint32(atom))
	}
	return c.write(to, item{kind: xproto.AtomAtom, width: 32}, data)
}

// sendNext sends the next piece of a parcel. An empty one is the end.
func (c *clipboard) sendNext(to recipient) {
	c.mu.Lock()
	defer c.mu.Unlock()
	p, ok := c.sending[to]
	if !ok {
		return
	}
	piece := p.rest[:min(c.chunk, len(p.rest))]
	p.rest = p.rest[len(piece):]
	if err := c.write(to, p.item, piece); err != nil || len(piece) == 0 {
		delete(c.sending, to)
	}
}

func (c *clipboard) write(to recipient, i item, data []byte) error {
	units := uint32(len(data) / int(i.width/8))
	return xproto.ChangePropertyChecked(c.conn.Conn, xproto.PropModeReplace, to.window, to.property, i.kind, i.width, units, data).Check()
}

// read asks the owner of a selection for its contents in one format.
func (c *clipboard) read(ctx context.Context, selection, format string) (item, error) {
	c.reading.Lock()
	defer c.reading.Unlock()
	from, err := c.conn.Atom(selection)
	if err != nil {
		return item{}, err
	}
	target, err := c.conn.Atom(format)
	if err != nil {
		return item{}, err
	}
	answers := make(chan xgb.Event, 64)
	c.expect(answers)
	defer c.expect(nil)
	if err := xproto.ConvertSelectionChecked(c.conn.Conn, c.window, from, target, c.inbox, 0).Check(); err != nil {
		return item{}, fmt.Errorf("read the clipboard: %w", err)
	}
	var property xproto.Atom
	err = await(ctx, answers, func(e xgb.Event) bool {
		n, ok := e.(xproto.SelectionNotifyEvent)
		property = n.Property
		return ok && n.Selection == from && n.Target == target
	})
	if err != nil {
		return item{}, err
	}
	if property == 0 {
		return item{}, errNoFormat
	}
	got, err := c.take()
	if err != nil || c.conn.AtomName(got.kind) != incremental {
		got.format = format
		return got, err
	}
	all := item{format: format}
	for {
		err := await(ctx, answers, func(e xgb.Event) bool {
			n, ok := e.(xproto.PropertyNotifyEvent)
			return ok && n.Atom == c.inbox && n.State == xproto.PropertyNewValue
		})
		if err != nil {
			return item{}, err
		}
		piece, err := c.take()
		if err != nil {
			return item{}, err
		}
		all.kind, all.width = piece.kind, piece.width
		if len(piece.data) == 0 {
			return all, nil
		}
		if all.data = append(all.data, piece.data...); len(all.data) > maxSnapshot {
			return item{}, errTooLarge
		}
	}
}

func (c *clipboard) expect(answers chan xgb.Event) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.answers = answers
}

// await waits for an event that fits.
func await(ctx context.Context, events <-chan xgb.Event, fits func(xgb.Event) bool) error {
	timeout := time.NewTimer(answerWait)
	defer timeout.Stop()
	for {
		select {
		case e := <-events:
			if fits(e) {
				return nil
			}
		case <-timeout.C:
			return errNoAnswer
		case <-ctx.Done():
			return ctx.Err()
		}
	}
}

// take returns what's in the inbox and empties it, which tells the sender to
// go on.
func (c *clipboard) take() (item, error) {
	reply, err := xproto.GetProperty(c.conn.Conn, true, c.window, c.inbox, xproto.GetPropertyTypeAny, 0, maxSnapshot/4).Reply()
	if err != nil {
		return item{}, fmt.Errorf("read the clipboard: %w", err)
	}
	if reply.BytesAfter > 0 {
		return item{}, errTooLarge
	}
	return item{kind: reply.Type, width: max(reply.Format, 8), data: reply.Value}, nil
}

// save returns the contents in all formats worth keeping.
func (c *clipboard) save(ctx context.Context) ([]item, error) {
	c.mu.Lock()
	ours, ok := c.offers[selClipboard]
	c.mu.Unlock()
	if ok {
		return ours, nil
	}
	selection, err := c.conn.Atom(selClipboard)
	if err != nil {
		return nil, err
	}
	owner, err := xproto.GetSelectionOwner(c.conn.Conn, selection).Reply()
	if err != nil {
		return nil, fmt.Errorf("find the clipboard's owner: %w", err)
	}
	if owner.Owner == 0 {
		return nil, nil
	}
	ctx, cancel := context.WithTimeout(ctx, saveBudget)
	defer cancel()
	list, err := c.read(ctx, selClipboard, "TARGETS")
	if err != nil {
		return nil, fmt.Errorf("list the clipboard's formats: %w", err)
	}
	var formats []string
	for b := list.data; len(b) >= 4; b = b[4:] {
		formats = append(formats, c.conn.AtomName(xproto.Atom(xgb.Get32(b))))
	}
	var items []item
	size := 0
	for _, format := range worthKeeping(formats, utf8Text) {
		got, readErr := c.read(ctx, selClipboard, format)
		if readErr != nil {
			err = readErr
			continue
		}
		if size += len(got.data); size > maxSnapshot {
			return nil, errTooLarge
		}
		if format == utf8Text {
			text, textErr := c.textItems(string(got.data), false)
			if textErr != nil {
				return nil, textErr
			}
			items = append(items, text...)
		} else {
			items = append(items, got)
		}
	}
	if len(items) == 0 && err != nil {
		return nil, fmt.Errorf("read the clipboard: %w", err)
	}
	return items, nil
}

// worthKeeping returns the formats to save, the most important ones first.
// What can be made from another format is left out: plain text has five names,
// and apps offer an image in every format they can write. Of the text, only the
// format main is kept.
func worthKeeping(formats []string, main string) []string {
	var keep []string
	isText := func(f string) bool {
		return f != main && (slices.Contains([]string{"STRING", "TEXT", "COMPOUND_TEXT", utf8Text}, f) || strings.HasPrefix(f, "text/plain"))
	}
	hasText := main != "" && slices.Contains(formats, main)
	image := "image/png"
	if !slices.Contains(formats, image) {
		i := slices.IndexFunc(formats, func(f string) bool { return strings.HasPrefix(f, "image/") })
		if i >= 0 {
			image = formats[i]
		}
	}
	for _, f := range formats {
		switch f {
		case "", "TARGETS", "TIMESTAMP", "MULTIPLE", "SAVE_TARGETS", "DELETE", "INSERT_SELECTION", "INSERT_PROPERTY":
			continue // not contents
		}
		if hasText && isText(f) || strings.HasPrefix(f, "image/") && f != image || slices.Contains(keep, f) {
			continue
		}
		keep = append(keep, f)
	}
	rank := func(f string) int {
		return slices.Index([]string{"text/uri-list", "text/html", main}, f)
	}
	slices.SortStableFunc(keep, func(a, b string) int { return rank(b) - rank(a) })
	return keep
}

// close hands what Voocl copied to the desktop's clipboard manager, if there
// is one, and ends the connection.
func (c *clipboard) close(ctx context.Context) {
	c.mu.Lock()
	_, ok := c.offers[selClipboard]
	c.mu.Unlock()
	if ok {
		if _, err := c.read(ctx, "CLIPBOARD_MANAGER", "SAVE_TARGETS"); err != nil && !errors.Is(err, errNoFormat) {
			c.log.Info("the clipboard manager didn't take over", "err", err)
		}
	}
	c.conn.Close()
	<-c.done
}
