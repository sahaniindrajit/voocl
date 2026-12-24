package services

import (
	"context"

	"github.com/sahaniindrajit/voocl/internal/history"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// History shows past dictations.
type History struct{ Base }

// Dictation is an entry of the history.
type Dictation struct {
	ID int64 `json:"id"`
	// CreatedAt is in milliseconds since 1970.
	CreatedAt       int64          `json:"createdAt"`
	Text            string         `json:"text"`
	Raw             string         `json:"raw"`
	App             string         `json:"app"` // empty if unknown
	Mode            settings.Mode  `json:"mode"`
	Style           settings.Style `json:"style"`
	TranscribeModel string         `json:"transcribeModel"`
	CleanupModel    string         `json:"cleanupModel"`
	AudioSeconds    float64        `json:"audioSeconds"`
	CostUSD         float64        `json:"costUsd"`
	Words           int            `json:"words"`
	LatencyMS       int64          `json:"latencyMs"`
}

// List returns dictations, newest first. search is part of a text or an app's
// name, and can be empty. before is the ID
// of the last entry of the page before, or 0.
func (h *History) List(ctx context.Context, search string, before int64, limit int) ([]Dictation, error) {
	entries, err := h.engine.History(ctx, history.Query{Search: search, Before: before, Limit: limit})
	list := make([]Dictation, 0, len(entries))
	for _, e := range entries {
		list = append(list, Dictation{
			ID: e.ID, CreatedAt: e.CreatedAt.UnixMilli(), Text: e.Final, Raw: e.Raw, App: e.AppName, Mode: e.Mode, Style: e.Style,
			TranscribeModel: e.TranscribeModel, CleanupModel: e.CleanupModel, AudioSeconds: e.Audio.Seconds(),
			CostUSD: e.CostUSD, Words: e.Words, LatencyMS: e.Latency.Milliseconds(),
		})
	}
	return list, h.message(err)
}

// Count returns how many dictations the history holds.
func (h *History) Count(ctx context.Context) (int, error) {
	n, err := h.engine.HistoryCount(ctx)
	return n, h.message(err)
}

// Copy puts the text of a dictation on the clipboard.
func (h *History) Copy(ctx context.Context, id int64) error {
	return h.message(h.engine.CopyEntry(ctx, id))
}

// Paste pastes a dictation into the app the user worked with last.
func (h *History) Paste(ctx context.Context, id int64) error {
	return h.message(h.engine.PasteEntry(ctx, id))
}

// Delete removes a dictation.
func (h *History) Delete(ctx context.Context, id int64) error {
	return h.message(h.engine.DeleteEntry(ctx, id))
}

// Restore puts back a dictation that was just deleted.
func (h *History) Restore(ctx context.Context, id int64) error {
	return h.message(h.engine.RestoreEntry(ctx, id))
}

// Clear removes all dictations.
func (h *History) Clear(ctx context.Context) error { return h.message(h.engine.ClearHistory(ctx)) }
