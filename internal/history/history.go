package history

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/usage"
)

// maxPage is the most entries List returns at once.
const maxPage = 200

// Entry is one dictation.
type Entry struct {
	ID              int64
	CreatedAt       time.Time
	Final, Raw      string
	Mode            settings.Mode
	Style           settings.Style
	TranscribeModel string
	CleanupModel    string
	Audio           time.Duration
	InputTokens     int
	OutputTokens    int
	CostUSD         float64
	Words           int
	Latency         time.Duration
	AppName         string
}

// Store keeps the history in the database.
type Store struct {
	db    *sql.DB
	clock clock.Clock
}

// NewStore returns a Store. The database must be open.
func NewStore(db *sql.DB, c clock.Clock) *Store { return &Store{db: db, clock: c} }

// Add saves a dictation and counts it toward usage. It fills in the ID, time,
// word count and cost.
func (s *Store) Add(ctx context.Context, e Entry) (Entry, error) {
	e.CreatedAt = s.clock.Now()
	spoken := e.Final
	if e.Style == settings.StyleEdit {
		spoken = e.Raw // the rest was there before
	}
	e.Words = len(strings.Fields(spoken))
	e.CostUSD, _ = usage.Cost(e.TranscribeModel, e.Audio, e.CleanupModel, e.InputTokens, e.OutputTokens)

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return Entry{}, fmt.Errorf("save dictation: %w", err)
	}
	defer func() { _ = tx.Rollback() }() // does nothing after a commit
	res, err := tx.ExecContext(ctx, "INSERT INTO dictations ("+columns+") VALUES (NULL, "+placeholders+")", values(e)...)
	if err != nil {
		return Entry{}, fmt.Errorf("save dictation: %w", err)
	}
	if e.ID, err = res.LastInsertId(); err != nil {
		return Entry{}, fmt.Errorf("save dictation: %w", err)
	}
	totals := usage.Totals{Dictations: 1, Words: e.Words, Audio: e.Audio, CostUSD: e.CostUSD}
	if err := usage.Add(ctx, tx, e.CreatedAt, totals); err != nil {
		return Entry{}, fmt.Errorf("save dictation: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return Entry{}, fmt.Errorf("save dictation: %w", err)
	}
	return e, nil
}

// Restore puts back an entry that was deleted, without counting it toward
// usage again. It keeps its ID, unless a new entry has taken it.
func (s *Store) Restore(ctx context.Context, e Entry) error {
	args := append([]any{e.ID, e.ID}, values(e)...)
	_, err := s.db.ExecContext(ctx, "INSERT INTO dictations ("+columns+`)
		VALUES (CASE WHEN EXISTS (SELECT 1 FROM dictations WHERE id = ?) THEN NULL ELSE ? END, `+placeholders+")", args...)
	if err != nil {
		return fmt.Errorf("restore dictation: %w", err)
	}
	return nil
}

// values are what's stored of an entry, in the order of columns after the ID.
func values(e Entry) []any {
	return []any{
		e.CreatedAt.UnixMilli(), e.Final, e.Raw, string(e.Mode), string(e.Style), e.TranscribeModel, e.CleanupModel,
		e.Audio.Seconds(), e.InputTokens, e.OutputTokens, e.CostUSD, e.Words, e.Latency.Milliseconds(), e.AppName,
	}
}

// Query selects entries for List.
type Query struct {
	// Search returns only entries whose text or app contains this. Optional.
	Search string
	// Before returns only entries older than the one with this ID, to load
	// the next page. 0 starts at the newest.
	Before int64
	// Limit is the number of entries to return.
	Limit int
}

const columns = `id, created_at, final_text, raw_text, mode, style, transcribe_model, cleanup_model,
	audio_seconds, input_tokens, output_tokens, cost_usd, words, latency_ms, app_name`

// placeholders are for the columns after the ID.
const placeholders = "?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?"

// List returns entries, newest first.
func (s *Store) List(ctx context.Context, q Query) ([]Entry, error) {
	where, args := []string{"1 = 1"}, []any{}
	if search := strings.TrimSpace(q.Search); search != "" {
		where = append(where, `(final_text LIKE ? ESCAPE '\' OR app_name LIKE ? ESCAPE '\')`)
		pattern := "%" + strings.NewReplacer(`\`, `\\`, "%", `\%`, "_", `\_`).Replace(search) + "%"
		args = append(args, pattern, pattern)
	}
	if q.Before > 0 {
		where = append(where, "id < ?")
		args = append(args, q.Before)
	}
	args = append(args, min(max(q.Limit, 1), maxPage))
	rows, err := s.db.QueryContext(ctx, "SELECT "+columns+" FROM dictations WHERE "+strings.Join(where, " AND ")+" ORDER BY id DESC LIMIT ?", args...) //nolint:gosec // only constant conditions, values are arguments
	if err != nil {
		return nil, fmt.Errorf("read history: %w", err)
	}
	defer rows.Close()
	var entries []Entry
	for rows.Next() {
		e, err := scan(rows.Scan)
		if err != nil {
			return nil, fmt.Errorf("read history: %w", err)
		}
		entries = append(entries, e)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read history: %w", err)
	}
	return entries, nil
}

// Count returns how many entries there are.
func (s *Store) Count(ctx context.Context) (int, error) {
	var n int
	if err := s.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM dictations").Scan(&n); err != nil {
		return 0, fmt.Errorf("count history: %w", err)
	}
	return n, nil
}

// Get returns one entry. ok is false if it doesn't exist.
func (s *Store) Get(ctx context.Context, id int64) (e Entry, ok bool, err error) {
	e, err = scan(s.db.QueryRowContext(ctx, "SELECT "+columns+" FROM dictations WHERE id = ?", id).Scan)
	if errors.Is(err, sql.ErrNoRows) {
		return Entry{}, false, nil
	}
	if err != nil {
		return Entry{}, false, fmt.Errorf("read history: %w", err)
	}
	return e, true, nil
}

func scan(read func(...any) error) (Entry, error) {
	var e Entry
	var created, latency int64
	var seconds float64
	err := read(&e.ID, &created, &e.Final, &e.Raw, &e.Mode, &e.Style, &e.TranscribeModel, &e.CleanupModel,
		&seconds, &e.InputTokens, &e.OutputTokens, &e.CostUSD, &e.Words, &latency, &e.AppName)
	e.CreatedAt = time.UnixMilli(created)
	e.Audio = time.Duration(seconds * float64(time.Second))
	e.Latency = time.Duration(latency) * time.Millisecond
	return e, err
}

// Delete removes one entry.
func (s *Store) Delete(ctx context.Context, id int64) error {
	if _, err := s.db.ExecContext(ctx, "DELETE FROM dictations WHERE id = ?", id); err != nil {
		return fmt.Errorf("delete dictation: %w", err)
	}
	return nil
}

// Clear removes all entries. Usage totals stay; they contain no text.
func (s *Store) Clear(ctx context.Context) error {
	if _, err := s.db.ExecContext(ctx, "DELETE FROM dictations"); err != nil {
		return fmt.Errorf("clear history: %w", err)
	}
	// The write-ahead log still holds the old rows until it's emptied.
	if _, err := s.db.ExecContext(ctx, "PRAGMA wal_checkpoint(TRUNCATE)"); err != nil {
		return fmt.Errorf("clear history: %w", err)
	}
	return nil
}

// Expire removes entries older than the given number of days.
func (s *Store) Expire(ctx context.Context, days int) (removed int64, err error) {
	limit := s.clock.Now().AddDate(0, 0, -days)
	res, err := s.db.ExecContext(ctx, "DELETE FROM dictations WHERE created_at < ?", limit.UnixMilli())
	if err != nil {
		return 0, fmt.Errorf("expire history: %w", err)
	}
	return res.RowsAffected()
}

// WordsByHour returns the words dictated in each hour of the day that contains
// day, in day's time zone. Entries removed from the history are not counted.
func (s *Store) WordsByHour(ctx context.Context, day time.Time) ([24]int, error) {
	var hours [24]int
	loc := day.Location()
	from := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, loc)
	to := from.AddDate(0, 0, 1)
	rows, err := s.db.QueryContext(ctx,
		"SELECT created_at, words FROM dictations WHERE created_at >= ? AND created_at < ?",
		from.UnixMilli(), to.UnixMilli())
	if err != nil {
		return hours, fmt.Errorf("read words by hour: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var at int64
		var words int
		if err := rows.Scan(&at, &words); err != nil {
			return hours, fmt.Errorf("read words by hour: %w", err)
		}
		hours[time.UnixMilli(at).In(loc).Hour()] += words
	}
	if err := rows.Err(); err != nil {
		return hours, fmt.Errorf("read words by hour: %w", err)
	}
	return hours, nil
}

// AppWords is how much was dictated into one app.
type AppWords struct {
	// App is the app's name. Empty where it wasn't known.
	App        string
	Dictations int
	Words      int
}

// WordsByApp returns the words dictated into each app, the most first.
// Entries removed from the history are not counted.
func (s *Store) WordsByApp(ctx context.Context) ([]AppWords, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT app_name, COUNT(*), SUM(words) AS total FROM dictations
		GROUP BY app_name ORDER BY total DESC, app_name`)
	if err != nil {
		return nil, fmt.Errorf("read words by app: %w", err)
	}
	defer rows.Close()
	var apps []AppWords
	for rows.Next() {
		var a AppWords
		if err := rows.Scan(&a.App, &a.Dictations, &a.Words); err != nil {
			return nil, fmt.Errorf("read words by app: %w", err)
		}
		apps = append(apps, a)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read words by app: %w", err)
	}
	return apps, nil
}
