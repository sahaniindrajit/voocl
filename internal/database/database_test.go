package database

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestOpen(t *testing.T) {
	// Spaces and special characters are common in Windows user names.
	path := filepath.Join(t.TempDir(), "Jörg & Ana #1", "voocl 100%.db")
	for range 2 { // create, then open again
		db, err := Open(t.Context(), path)
		if err != nil {
			t.Fatalf("Open() = %v", err)
		}
		var version, tables int
		if err := db.QueryRowContext(t.Context(), "PRAGMA user_version").Scan(&version); err != nil {
			t.Fatal(err)
		}
		if err := db.QueryRowContext(t.Context(), "SELECT count(*) FROM sqlite_master WHERE type = 'table'").Scan(&tables); err != nil {
			t.Fatal(err)
		}
		if version != len(migrations) || tables != 4 {
			t.Errorf("version %d with %d tables, want %d with 4", version, tables, len(migrations))
		}
		if err := db.Close(); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := os.Stat(path); err != nil {
		t.Errorf("the file isn't where it should be: %v", err)
	}
}

func TestOpenErrors(t *testing.T) {
	t.Run("newer version", func(t *testing.T) {
		path := filepath.Join(t.TempDir(), "voocl.db")
		db, err := Open(t.Context(), path)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := db.ExecContext(t.Context(), "PRAGMA user_version = 999"); err != nil {
			t.Fatal(err)
		}
		if err := db.Close(); err != nil {
			t.Fatal(err)
		}
		if _, err := Open(t.Context(), path); !errors.Is(err, ErrNewer) {
			t.Errorf("Open() = %v, want ErrNewer", err)
		}
	})
	t.Run("not a database", func(t *testing.T) {
		path := filepath.Join(t.TempDir(), "voocl.db")
		if err := os.WriteFile(path, []byte("this is a text file, not a database at all"), 0o600); err != nil {
			t.Fatal(err)
		}
		if _, err := Open(t.Context(), path); err == nil {
			t.Error("Open() succeeded on a text file")
		}
	})
}
