package paste

import (
	"context"
	"errors"
	"log/slog"
	"slices"

	"github.com/sahaniindrajit/voocl/internal/wayland"
)

// store keeps what's copied in a Wayland session: in the desktop's own
// clipboard where it shares it with Voocl (KDE Plasma, wlroots), and otherwise
// in the one of its X server for older apps, which GNOME keeps in step.
type store interface {
	// save returns the clipboard and the selected text.
	save(ctx context.Context) (snapshot, error)
	restore(ctx context.Context, s snapshot) error
	setText(ctx context.Context, text string, temporary bool) error
	text(ctx context.Context) (string, error)
	sequence() uint32
	// selectToo offers what Voocl copied as the selected text as well.
	selectToo() error
	close(ctx context.Context)
}

func newStore(ctx context.Context, log *slog.Logger) (store, error) {
	shared, err := newSharedStore(ctx, log)
	if err == nil {
		log.Info("the clipboard is the desktop's own")
		return shared, nil
	}
	log.Info("the clipboard is the one of the X server", "reason", err)
	x, err := newX11System(ctx, log)
	if err != nil {
		return nil, err
	}
	return x11Store{x}, nil
}

// x11Store is the clipboard of the X server.
type x11Store struct{ *x11System }

// x11Snapshot is the user's clipboard, and the text that's selected elsewhere.
type x11Snapshot struct {
	clipboard snapshot
	selected  []item
}

func (s x11Store) save(ctx context.Context) (snapshot, error) {
	saved, err := s.x11System.save(ctx)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, saveBudget)
	defer cancel()
	var selected []item
	if got, err := s.clip.read(ctx, selPrimary, utf8Text); err == nil { // losing it doesn't hurt much
		selected, _ = s.clip.textItems(string(got.data), false)
	}
	return x11Snapshot{saved, selected}, nil
}

func (s x11Store) restore(ctx context.Context, saved snapshot) error {
	x, ok := saved.(x11Snapshot)
	if !ok {
		return errors.New("restore the clipboard: not a snapshot")
	}
	return errors.Join(s.x11System.restore(ctx, x.clipboard), s.clip.offer(selPrimary, x.selected))
}

func (s x11Store) selectToo() error {
	items, err := s.clip.save(context.Background()) // our own text, so this doesn't wait for anyone
	if err != nil {
		return err
	}
	return s.clip.offer(selPrimary, items)
}

// sharedStore is the desktop's own clipboard.
type sharedStore struct {
	conn *wayland.Conn
	clip *wayland.Clipboard
}

// sharedSnapshot is the user's clipboard, and the text that's selected
// elsewhere.
type sharedSnapshot struct {
	copied, selected []wayland.Item
}

// The names of text, the one Wayland apps use first.
var textFormats = []string{textMime, "text/plain", utf8Text, "TEXT", "STRING"}

func newSharedStore(ctx context.Context, log *slog.Logger) (*sharedStore, error) {
	conn, err := wayland.Connect(ctx, log)
	if err != nil {
		return nil, err
	}
	clip, err := conn.Clipboard(ctx)
	if err != nil {
		conn.Close()
		return nil, err
	}
	return &sharedStore{conn, clip}, nil
}

func (s *sharedStore) save(ctx context.Context) (snapshot, error) {
	ctx, cancel := context.WithTimeout(ctx, saveBudget)
	defer cancel()
	copied, err := s.saveCopied(ctx)
	if err != nil {
		return nil, err
	}
	var selected []wayland.Item
	if text, err := s.readText(ctx, wayland.Selected); err == nil && text != "" { // losing it doesn't hurt much
		selected = sharedText(text, false)
	}
	return sharedSnapshot{copied, selected}, nil
}

// saveCopied returns the clipboard in all formats worth keeping.
func (s *sharedStore) saveCopied(ctx context.Context) ([]wayland.Item, error) {
	if own, ok := s.clip.Own(wayland.Copied); ok {
		return own, nil
	}
	formats := s.clip.Formats(wayland.Copied)
	main := ""
	for _, f := range textFormats[:3] {
		if slices.Contains(formats, f) {
			main = f
			break
		}
	}
	var items []wayland.Item
	var err error
	size := 0
	for _, format := range worthKeeping(formats, main) {
		data, readErr := s.clip.Read(ctx, wayland.Copied, format, maxSnapshot-size)
		if errors.Is(readErr, wayland.ErrTooLarge) {
			return nil, errTooLarge
		}
		if readErr != nil {
			err = readErr
			continue
		}
		size += len(data)
		if format == main {
			items = append(items, sharedText(string(data), false)...)
		} else {
			items = append(items, wayland.Item{Format: format, Data: data})
		}
	}
	if len(items) == 0 && err != nil {
		return nil, err
	}
	return items, nil
}

func (s *sharedStore) restore(ctx context.Context, saved snapshot) error {
	w, ok := saved.(sharedSnapshot)
	if !ok {
		return errors.New("restore the clipboard: not a snapshot")
	}
	return errors.Join(s.clip.Offer(ctx, wayland.Copied, w.copied), s.clip.Offer(ctx, wayland.Selected, w.selected))
}

func (s *sharedStore) setText(ctx context.Context, text string, temporary bool) error {
	return s.clip.Offer(ctx, wayland.Copied, sharedText(text, temporary))
}

func (s *sharedStore) text(ctx context.Context) (string, error) {
	return s.readText(ctx, wayland.Copied)
}

// readText returns the text in a selection, or "" if there's none.
func (s *sharedStore) readText(ctx context.Context, sel wayland.Selection) (string, error) {
	formats := s.clip.Formats(sel)
	for _, f := range textFormats[:3] {
		if slices.Contains(formats, f) {
			data, err := s.clip.Read(ctx, sel, f, maxSnapshot)
			return string(data), err
		}
	}
	return "", nil
}

func (s *sharedStore) sequence() uint32 { return s.clip.Changes() }

func (s *sharedStore) selectToo() error {
	items, ok := s.clip.Own(wayland.Copied)
	if !ok {
		return errors.New("the text isn't on the clipboard anymore")
	}
	return s.clip.Offer(context.Background(), wayland.Selected, items) // it doesn't wait longer than a second
}

func (s *sharedStore) close(context.Context) {
	s.clip.Close()
	s.conn.Close()
}

// sharedText returns text in all formats that apps ask for.
func sharedText(text string, temporary bool) []wayland.Item {
	items := make([]wayland.Item, 0, len(textFormats)+1)
	for _, f := range textFormats {
		items = append(items, wayland.Item{Format: f, Data: []byte(text)})
	}
	if temporary {
		// Clipboard managers don't keep what has this mark.
		items = append(items, wayland.Item{Format: passwordHint, Data: []byte("secret")})
	}
	return items
}
