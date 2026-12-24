package engine

import (
	"context"
	"errors"
	"time"

	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/session"
	"github.com/sahaniindrajit/voocl/internal/textrules"
	"github.com/sahaniindrajit/voocl/internal/usage"
)

// rules is the dictionary and the snippets, ready to use.
type rules struct {
	rules      *textrules.Rules
	dictionary []string
}

func (e *Engine) loadRules(ctx context.Context) error {
	compiled, dictionary, err := e.rules.Rules(ctx)
	if err != nil {
		return err
	}
	e.compiled.Store(&rules{compiled, dictionary})
	return nil
}

// Words returns the dictionary.
func (e *Engine) Words(ctx context.Context) ([]textrules.Word, error) { return e.rules.Words(ctx) }

// SaveWord adds or changes a word.
func (e *Engine) SaveWord(ctx context.Context, w textrules.Word) (textrules.Word, error) {
	w, err := e.rules.SaveWord(ctx, w)
	if err != nil {
		return w, err
	}
	return w, e.loadRules(ctx)
}

// DeleteWord removes a word.
func (e *Engine) DeleteWord(ctx context.Context, id int64) error {
	return errors.Join(e.rules.DeleteWord(ctx, id), e.loadRules(ctx))
}

// Snippets returns all snippets.
func (e *Engine) Snippets(ctx context.Context) ([]textrules.Snippet, error) {
	return e.rules.Snippets(ctx)
}

// SaveSnippet adds or changes a snippet.
func (e *Engine) SaveSnippet(ctx context.Context, s textrules.Snippet) (textrules.Snippet, error) {
	s, err := e.rules.SaveSnippet(ctx, s)
	if err != nil {
		return s, err
	}
	return s, e.loadRules(ctx)
}

// DeleteSnippet removes a snippet.
func (e *Engine) DeleteSnippet(ctx context.Context, id int64) error {
	return errors.Join(e.rules.DeleteSnippet(ctx, id), e.loadRules(ctx))
}

// History returns past dictations.
func (e *Engine) History(ctx context.Context, q history.Query) ([]history.Entry, error) {
	return e.history.List(ctx, q)
}

// HistoryCount returns how many dictations the history holds.
func (e *Engine) HistoryCount(ctx context.Context) (int, error) {
	return e.history.Count(ctx)
}

// undoFor is how long RestoreEntry can bring back a deleted dictation.
const undoFor = time.Minute

// DeleteEntry removes a dictation from history. For a minute, RestoreEntry
// can bring it back from memory.
func (e *Engine) DeleteEntry(ctx context.Context, id int64) error {
	entry, ok, err := e.history.Get(ctx, id)
	if err != nil || !ok {
		return err
	}
	if err := e.history.Delete(ctx, id); err != nil {
		return err
	}
	e.deleted.Store(id, &entry)
	e.clock.AfterFunc(undoFor, func() { e.deleted.CompareAndDelete(id, &entry) })
	return e.afterDeleting(ctx, nil)
}

// RestoreEntry puts back a dictation that was just deleted. It does nothing if
// that was too long ago.
func (e *Engine) RestoreEntry(ctx context.Context, id int64) error {
	value, _ := e.deleted.LoadAndDelete(id)
	entry, ok := value.(*history.Entry)
	if !ok {
		return nil
	}
	return e.afterDeleting(ctx, e.history.Restore(ctx, *entry))
}

// ClearHistory removes all dictations from history.
func (e *Engine) ClearHistory(ctx context.Context) error {
	e.deleted.Clear()
	if err := e.history.Clear(ctx); err != nil {
		return err
	}
	e.removeOldIcons(ctx)
	return e.afterDeleting(ctx, nil)
}

// afterDeleting makes sure Paste last doesn't bring back deleted text, and
// does bring back restored text.
func (e *Engine) afterDeleting(ctx context.Context, err error) error {
	if err != nil {
		return err
	}
	last, err := e.lastText(ctx)
	e.session.SetLastText(last)
	e.emit(Event{Kind: EventHistory})
	return err
}

// lastText returns the newest text in history, or "".
func (e *Engine) lastText(ctx context.Context) (string, error) {
	entries, err := e.history.List(ctx, history.Query{Limit: 1})
	if err != nil || len(entries) == 0 {
		return "", err
	}
	return entries[0].Final, nil
}

// CopyEntry puts the text of a past dictation on the clipboard.
func (e *Engine) CopyEntry(ctx context.Context, id int64) error {
	entry, ok, err := e.history.Get(ctx, id)
	if err != nil || !ok {
		return err
	}
	return e.parts.paster.Copy(ctx, entry.Final)
}

// PasteEntry pastes a past dictation into the app the user worked with last.
func (e *Engine) PasteEntry(ctx context.Context, id int64) error {
	entry, ok, err := e.history.Get(ctx, id)
	if err != nil || !ok {
		return err
	}
	e.parts.paster.FocusLastApp(ctx) // if there's none, the text is copied
	e.session.PasteText(entry.Final)
	return nil
}

// PasteLast pastes the last dictation into the app the user worked with last,
// for the tray menu.
func (e *Engine) PasteLast(ctx context.Context) {
	e.parts.paster.FocusLastApp(ctx) // if there's none, the text is copied
	e.session.Send(session.InputPasteLast)
}

// CopyLast puts the last dictation on the clipboard.
func (e *Engine) CopyLast() { e.session.Send(session.InputCopyLast) }

// Usage returns the totals for the Usage page.
func (e *Engine) Usage(ctx context.Context) (usage.Summary, error) { return e.usage.Summary(ctx) }

// UsageDays returns the totals of the last n days, oldest first, for the
// Usage page's chart.
func (e *Engine) UsageDays(ctx context.Context, n int) ([]usage.Day, error) {
	return e.usage.Days(ctx, n)
}

// UsageStreaks returns the runs of days in a row with dictations, for the
// Usage page.
func (e *Engine) UsageStreaks(ctx context.Context) (usage.Streaks, error) {
	return e.usage.Streaks(ctx)
}

// WordsByHour returns the words dictated in each hour of today, local time,
// for the Usage page's chart of today.
func (e *Engine) WordsByHour(ctx context.Context) ([24]int, error) {
	return e.history.WordsByHour(ctx, e.clock.Now().Local())
}

// WordsByApp returns the words dictated into each app, the most first, as far
// back as the history goes, for the Usage page.
func (e *Engine) WordsByApp(ctx context.Context) ([]history.AppWords, error) {
	return e.history.WordsByApp(ctx)
}
