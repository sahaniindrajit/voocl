package appicon

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
)

// lookAgain is how old a copy gets before the icon is read again, because apps
// change theirs.
const lookAgain = 30 * 24 * time.Hour

// Store keeps the icons of the apps in the history, by the app's name. The
// files are named by a hash, so the folder doesn't list the apps.
type Store struct {
	dir   string
	clock clock.Clock
	mu    sync.Mutex // guards changes to the files
}

// NewStore returns a Store that keeps its files in dir.
func NewStore(dir string, c clock.Clock) *Store { return &Store{dir: dir, clock: c} }

func (s *Store) path(name string) string {
	sum := sha256.Sum256([]byte(name))
	return filepath.Join(s.dir, hex.EncodeToString(sum[:16]))
}

// Save keeps an app's icon, unless there's a recent one. read gets the icon.
func (s *Store) Save(name string, read func() ([]byte, error)) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	path := s.path(name)
	if info, err := os.Stat(path); err == nil && s.clock.Now().Sub(info.ModTime()) < lookAgain {
		return nil
	}
	data, err := read()
	if err != nil {
		return err
	}
	if err := os.MkdirAll(s.dir, 0o700); err != nil {
		return fmt.Errorf("save icon: %w", err)
	}
	temporary := path + ".new"
	if err := os.WriteFile(temporary, data, 0o600); err != nil {
		return fmt.Errorf("save icon: %w", err)
	}
	if err := os.Rename(temporary, path); err != nil {
		return fmt.Errorf("save icon: %w", err)
	}
	return nil
}

// Load returns an app's icon. ok is false if there's none.
func (s *Store) Load(name string) (icon Icon, ok bool) {
	data, err := readFile(s.path(name))
	if err != nil {
		return Icon{}, false
	}
	icon.Data = data
	if isPNG(data) {
		img, err := decodePNG(data)
		if err != nil {
			return Icon{}, false
		}
		icon.Tone = toneOf(img)
	}
	return icon, true
}

// Keep removes the icons of all apps but these.
func (s *Store) Keep(names []string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	files, err := os.ReadDir(s.dir)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("remove icons: %w", err)
	}
	keep := map[string]bool{}
	for _, n := range names {
		keep[filepath.Base(s.path(n))] = true
	}
	var failed error
	for _, f := range files {
		if !keep[f.Name()] {
			failed = errors.Join(failed, os.Remove(filepath.Join(s.dir, f.Name())))
		}
	}
	if failed != nil {
		return fmt.Errorf("remove icons: %w", failed)
	}
	return nil
}
