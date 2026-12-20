package database

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"strings"

	_ "modernc.org/sqlite" // SQLite driver in pure Go
)

// ErrNewer is returned when the file was made by a newer version of Voocl.
var ErrNewer = errors.New("database was created by a newer version of Voocl")

// migrations bring the tables from one version to the next. Never change one
// that has been released; add another.
var migrations = []string{
	`CREATE TABLE dictations (
		id               INTEGER PRIMARY KEY,
		created_at       INTEGER NOT NULL, -- Unix milliseconds
		final_text       TEXT    NOT NULL,
		raw_text         TEXT    NOT NULL,
		mode             TEXT    NOT NULL,
		style            TEXT    NOT NULL,
		transcribe_model TEXT    NOT NULL,
		cleanup_model    TEXT    NOT NULL,
		audio_seconds    REAL    NOT NULL,
		input_tokens     INTEGER NOT NULL,
		output_tokens    INTEGER NOT NULL,
		cost_usd         REAL    NOT NULL,
		words            INTEGER NOT NULL,
		latency_ms       INTEGER NOT NULL,
		app_name         TEXT    NOT NULL DEFAULT ''
	);
	CREATE INDEX dictations_created_at ON dictations (created_at);

	-- Totals per day, without any text. They outlive the history.
	CREATE TABLE usage_days (
		day           TEXT PRIMARY KEY, -- YYYY-MM-DD, local time
		dictations    INTEGER NOT NULL,
		words         INTEGER NOT NULL,
		audio_seconds REAL    NOT NULL,
		cost_usd      REAL    NOT NULL
	);

	CREATE TABLE words (
		id          INTEGER PRIMARY KEY,
		word        TEXT NOT NULL UNIQUE COLLATE NOCASE,
		sounds_like TEXT NOT NULL
	);

	CREATE TABLE snippets (
		id          INTEGER PRIMARY KEY,
		trigger     TEXT NOT NULL UNIQUE COLLATE NOCASE,
		replacement TEXT NOT NULL
	);`,
}

// Open opens the database file, creating it and its folder if needed, and
// updates its tables.
func Open(ctx context.Context, path string) (*sql.DB, error) {
	path, err := filepath.Abs(path)
	if err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}
	// secure_delete overwrites deleted text, so "Clear history" really does.
	pragmas := url.Values{"_pragma": {
		"busy_timeout(5000)", "journal_mode(WAL)", "synchronous(NORMAL)", "secure_delete(ON)", "cache_size(-512)",
	}}
	db, err := sql.Open("sqlite", fileURL(path, pragmas))
	if err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}
	// One connection is enough, saves memory and rules out lock conflicts.
	db.SetMaxOpenConns(1)
	if err := migrate(ctx, db); err != nil {
		return nil, errors.Join(fmt.Errorf("open database: %w", err), db.Close())
	}
	return db, nil
}

// fileURL returns the path as the file: URL that SQLite expects. Characters
// such as # and % in folder names have to be escaped.
func fileURL(path string, query url.Values) string {
	path = filepath.ToSlash(path)
	if !strings.HasPrefix(path, "/") {
		path = "/" + path // C:/Users/... becomes /C:/Users/...
	}
	u := url.URL{Scheme: "file", Path: path, RawQuery: query.Encode()}
	return u.String()
}

func migrate(ctx context.Context, db *sql.DB) error {
	var version int
	if err := db.QueryRowContext(ctx, "PRAGMA user_version").Scan(&version); err != nil {
		return fmt.Errorf("read version: %w", err)
	}
	if version > len(migrations) {
		return ErrNewer
	}
	for ; version < len(migrations); version++ {
		if err := apply(ctx, db, version); err != nil {
			return fmt.Errorf("update to version %d: %w", version+1, err)
		}
	}
	return nil
}

func apply(ctx context.Context, db *sql.DB, version int) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }() // does nothing after a commit
	if _, err := tx.ExecContext(ctx, migrations[version]); err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, fmt.Sprintf("PRAGMA user_version = %d", version+1)); err != nil {
		return err
	}
	return tx.Commit()
}
