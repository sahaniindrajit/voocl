package usage

import (
	"context"
	"database/sql"
	"fmt"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
)

// Totals sums up the dictations of a period.
type Totals struct {
	Dictations int
	Words      int
	Audio      time.Duration
	CostUSD    float64
}

// WordsPerMinute is the average speaking speed.
func (t Totals) WordsPerMinute() int {
	if t.Audio <= 0 {
		return 0
	}
	return int(float64(t.Words)/t.Audio.Minutes() + 0.5)
}

// TimeSaved estimates how much longer typing would have taken.
func (t Totals) TimeSaved() time.Duration {
	typing := time.Duration(float64(t.Words) / typingSpeed * float64(time.Minute))
	return max(typing-t.Audio, 0)
}

// Summary holds the totals for each period on the Usage page.
type Summary struct {
	Today, Week, Month, AllTime Totals
}

// Store reads and writes the totals.
type Store struct {
	db    *sql.DB
	clock clock.Clock
}

// NewStore returns a Store. The database must be open.
func NewStore(db *sql.DB, c clock.Clock) *Store { return &Store{db: db, clock: c} }

const dayFormat = "2006-01-02"

// Execer is a database or a transaction.
type Execer interface {
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
}

// Add counts t toward the day at, as part of a transaction of the caller.
func Add(ctx context.Context, tx Execer, at time.Time, t Totals) error {
	_, err := tx.ExecContext(ctx, `
		INSERT INTO usage_days (day, dictations, words, audio_seconds, cost_usd) VALUES (?, ?, ?, ?, ?)
		ON CONFLICT (day) DO UPDATE SET
			dictations    = dictations + excluded.dictations,
			words         = words + excluded.words,
			audio_seconds = audio_seconds + excluded.audio_seconds,
			cost_usd      = cost_usd + excluded.cost_usd`,
		at.Local().Format(dayFormat), t.Dictations, t.Words, t.Audio.Seconds(), t.CostUSD)
	if err != nil {
		return fmt.Errorf("add usage: %w", err)
	}
	return nil
}

// Summary returns the totals. Week and Month are the last 7 and 30 days,
// including today.
func (s *Store) Summary(ctx context.Context) (Summary, error) {
	today := s.clock.Now().Local()
	var sum Summary
	for _, p := range []struct {
		since string
		into  *Totals
	}{
		{today.Format(dayFormat), &sum.Today},
		{today.AddDate(0, 0, -6).Format(dayFormat), &sum.Week},
		{today.AddDate(0, 0, -29).Format(dayFormat), &sum.Month},
		{"", &sum.AllTime},
	} {
		var seconds float64
		err := s.db.QueryRowContext(ctx, `
			SELECT coalesce(sum(dictations), 0), coalesce(sum(words), 0), coalesce(sum(audio_seconds), 0.0), coalesce(sum(cost_usd), 0.0)
			FROM usage_days WHERE day >= ?`, p.since).
			Scan(&p.into.Dictations, &p.into.Words, &seconds, &p.into.CostUSD)
		if err != nil {
			return Summary{}, fmt.Errorf("read usage: %w", err)
		}
		p.into.Audio = time.Duration(seconds * float64(time.Second))
	}
	return sum, nil
}

// Day holds the totals of one day.
type Day struct {
	// Date is the local day, as YYYY-MM-DD.
	Date       string
	Words      int
	Dictations int
	Audio      time.Duration
}

// Days returns the last n days, oldest first and ending today. Days without
// dictations are included with zeros.
func (s *Store) Days(ctx context.Context, n int) ([]Day, error) {
	if n <= 0 {
		return nil, nil
	}
	today := s.clock.Now().Local()
	days := make([]Day, n)
	index := make(map[string]int, n)
	for i := range days {
		date := today.AddDate(0, 0, i-n+1).Format(dayFormat)
		days[i].Date = date
		index[date] = i
	}
	rows, err := s.db.QueryContext(ctx,
		`SELECT day, words, dictations, audio_seconds FROM usage_days WHERE day >= ? AND day <= ?`,
		days[0].Date, days[n-1].Date)
	if err != nil {
		return nil, fmt.Errorf("read usage days: %w", err)
	}
	defer rows.Close()
	for rows.Next() {
		var d Day
		var seconds float64
		if err := rows.Scan(&d.Date, &d.Words, &d.Dictations, &seconds); err != nil {
			return nil, fmt.Errorf("read usage day: %w", err)
		}
		d.Audio = time.Duration(seconds * float64(time.Second))
		if i, ok := index[d.Date]; ok {
			days[i] = d
		}
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read usage days: %w", err)
	}
	return days, nil
}
