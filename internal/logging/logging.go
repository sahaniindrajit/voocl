// Package logging writes the log file.
//
// Logs hold events and error causes only: never audio, text or API keys.
package logging

import (
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"sync"
)

const (
	fileName = "voocl.log"
	// maxSize is when a new file is started. One old file is kept.
	maxSize = 1 << 20
)

// New returns a logger that writes to a file in dir, and a function to close
// the file.
func New(dir string, level slog.Level) (*slog.Logger, func() error, error) {
	f, err := openFile(dir, maxSize)
	if err != nil {
		return nil, nil, err
	}
	return slog.New(slog.NewTextHandler(f, &slog.HandlerOptions{Level: level})), f.Close, nil
}

// file is a log file that starts over when it gets too big.
type file struct {
	path string
	max  int64

	mu   sync.Mutex
	out  *os.File
	size int64
}

var _ io.WriteCloser = (*file)(nil)

func openFile(dir string, limit int64) (*file, error) {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, fmt.Errorf("create log folder: %w", err)
	}
	f := &file{path: filepath.Join(dir, fileName), max: limit}
	if err := f.open(); err != nil {
		return nil, err
	}
	return f, nil
}

func (f *file) open() error {
	out, err := os.OpenFile(f.path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return fmt.Errorf("open log file: %w", err)
	}
	info, err := out.Stat()
	if err != nil {
		return errors.Join(fmt.Errorf("open log file: %w", err), out.Close())
	}
	f.out, f.size = out, info.Size()
	return nil
}

// Write adds a log entry.
func (f *file) Write(p []byte) (int, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.out == nil {
		return 0, os.ErrClosed
	}
	if f.size > 0 && f.size+int64(len(p)) > f.max {
		if err := f.rotate(); err != nil {
			return 0, err
		}
	}
	n, err := f.out.Write(p)
	f.size += int64(n)
	return n, err
}

func (f *file) rotate() error {
	err := f.out.Close()
	f.out = nil
	if err != nil {
		return fmt.Errorf("close log file: %w", err)
	}
	// If the old file can't be replaced, logging goes on in the current one.
	_ = os.Rename(f.path, f.path+".old")
	return f.open()
}

// Close closes the file. Later entries are lost.
func (f *file) Close() error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.out == nil {
		return nil
	}
	err := f.out.Close()
	f.out = nil
	return err
}
