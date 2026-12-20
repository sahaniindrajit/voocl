package textrules

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
)

// Errors for entries the user has to fix.
var (
	ErrEmpty     = errors.New("needs at least one letter or digit")
	ErrNoText    = errors.New("replacement is empty")
	ErrDuplicate = errors.New("already exists")
)

// Store keeps the dictionary and snippets in the database.
type Store struct {
	db *sql.DB
}

// NewStore returns a Store. The database must be open.
func NewStore(db *sql.DB) *Store { return &Store{db: db} }

// Words returns the dictionary in alphabetical order.
func (s *Store) Words(ctx context.Context) ([]Word, error) {
	return list(ctx, s.db, "SELECT id, word, sounds_like FROM words ORDER BY word COLLATE NOCASE",
		func(scan func(...any) error, w *Word) error { return scan(&w.ID, &w.Word, &w.SoundsLike) })
}

// Snippets returns all snippets in alphabetical order.
func (s *Store) Snippets(ctx context.Context) ([]Snippet, error) {
	return list(ctx, s.db, "SELECT id, trigger, replacement FROM snippets ORDER BY trigger COLLATE NOCASE",
		func(scan func(...any) error, n *Snippet) error { return scan(&n.ID, &n.Trigger, &n.Replacement) })
}

// SaveWord adds a word, or changes the one with the same ID.
func (s *Store) SaveWord(ctx context.Context, w Word) (Word, error) {
	w.Word = strings.Join(strings.Fields(w.Word), " ")
	w.SoundsLike = strings.Join(strings.Fields(w.SoundsLike), " ")
	if _, ok := parsePhrase(w.Word); !ok {
		return Word{}, fmt.Errorf("save word: %w", ErrEmpty)
	}
	id, err := s.save(ctx, "words", "word", "sounds_like", w.ID, w.Word, w.SoundsLike)
	if err != nil {
		return Word{}, fmt.Errorf("save word: %w", err)
	}
	w.ID = id
	return w, nil
}

// SaveSnippet adds a snippet, or changes the one with the same ID.
func (s *Store) SaveSnippet(ctx context.Context, n Snippet) (Snippet, error) {
	n.Trigger = strings.Join(strings.Fields(n.Trigger), " ")
	if _, ok := parsePhrase(n.Trigger); !ok {
		return Snippet{}, fmt.Errorf("save snippet: %w", ErrEmpty)
	}
	if strings.TrimSpace(n.Replacement) == "" {
		return Snippet{}, fmt.Errorf("save snippet: %w", ErrNoText)
	}
	id, err := s.save(ctx, "snippets", "trigger", "replacement", n.ID, n.Trigger, n.Replacement)
	if err != nil {
		return Snippet{}, fmt.Errorf("save snippet: %w", err)
	}
	n.ID = id
	return n, nil
}

// DeleteWord removes a word.
func (s *Store) DeleteWord(ctx context.Context, id int64) error {
	if _, err := s.db.ExecContext(ctx, "DELETE FROM words WHERE id = ?", id); err != nil {
		return fmt.Errorf("delete word: %w", err)
	}
	return nil
}

// DeleteSnippet removes a snippet.
func (s *Store) DeleteSnippet(ctx context.Context, id int64) error {
	if _, err := s.db.ExecContext(ctx, "DELETE FROM snippets WHERE id = ?", id); err != nil {
		return fmt.Errorf("delete snippet: %w", err)
	}
	return nil
}

// Rules returns everything compiled, and the dictionary words as hints for
// transcription and cleanup.
func (s *Store) Rules(ctx context.Context) (rules *Rules, dictionary []string, err error) {
	words, err := s.Words(ctx)
	if err != nil {
		return nil, nil, err
	}
	snippets, err := s.Snippets(ctx)
	if err != nil {
		return nil, nil, err
	}
	for _, w := range words {
		dictionary = append(dictionary, w.Word)
	}
	return Compile(words, snippets), dictionary, nil
}

// save writes one row of a table with a unique key column and a value column.
// The names are constants from this file, never user input.
func (s *Store) save(ctx context.Context, table, keyColumn, valueColumn string, id int64, key, value string) (int64, error) {
	var taken int64
	err := s.db.QueryRowContext(ctx, "SELECT id FROM "+table+" WHERE "+keyColumn+" = ? AND id != ?", key, id).Scan(&taken)
	switch {
	case err == nil:
		return 0, ErrDuplicate
	case !errors.Is(err, sql.ErrNoRows):
		return 0, err
	}
	if id == 0 {
		res, err := s.db.ExecContext(ctx, "INSERT INTO "+table+" ("+keyColumn+", "+valueColumn+") VALUES (?, ?)", key, value) //nolint:gosec // constant names
		if err != nil {
			return 0, err
		}
		return res.LastInsertId()
	}
	_, err = s.db.ExecContext(ctx, "UPDATE "+table+" SET "+keyColumn+" = ?, "+valueColumn+" = ? WHERE id = ?", key, value, id) //nolint:gosec // constant names
	return id, err
}

func list[T any](ctx context.Context, db *sql.DB, query string, read func(scan func(...any) error, v *T) error) ([]T, error) {
	rows, err := db.QueryContext(ctx, query)
	if err != nil {
		return nil, fmt.Errorf("read rules: %w", err)
	}
	defer rows.Close()
	var out []T
	for rows.Next() {
		var v T
		if err := read(rows.Scan, &v); err != nil {
			return nil, fmt.Errorf("read rules: %w", err)
		}
		out = append(out, v)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("read rules: %w", err)
	}
	return out, nil
}
