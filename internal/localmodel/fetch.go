package localmodel

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"time"
)

// Errors the user can do something about.
var (
	// ErrConnection means a server couldn't be reached or stopped answering.
	ErrConnection = errors.New("download interrupted")
	// ErrDamaged means a file arrived with the wrong content, twice.
	ErrDamaged = errors.New("downloaded file is damaged")
	// ErrDiskFull means there isn't enough space for the files.
	ErrDiskFull = errors.New("not enough disk space")
)

const (
	// attempts is how often a download is continued before giving up. Attempts
	// that made progress don't count.
	attempts = 5
	// stallLimit ends a connection that stopped sending data.
	stallLimit = 30 * time.Second
)

type fetcher struct {
	http *http.Client
	// pause returns how long to wait before an attempt.
	pause func(attempt int) time.Duration
	stall time.Duration
}

// fetch downloads d to path and verifies it. onBytes gets the number of bytes
// that are there so far.
func (f fetcher) fetch(ctx context.Context, d download, path string, onBytes func(int64)) error {
	part := path + ".part"
	for try := range 2 {
		if err := f.complete(ctx, d, part, onBytes); err != nil {
			return err
		}
		sum, err := checksum(part)
		if err != nil {
			return err
		}
		if sum == d.sha256 {
			return os.Rename(part, path)
		}
		if err := os.Remove(part); err != nil {
			return fmt.Errorf("delete damaged file: %w", err)
		}
		if try == 0 {
			onBytes(0)
		}
	}
	return ErrDamaged
}

// complete downloads until part has its full size.
func (f fetcher) complete(ctx context.Context, d download, part string, onBytes func(int64)) error {
	failed := 0
	for {
		before := sizeOf(part)
		err := f.attempt(ctx, d, part, onBytes)
		if err == nil || ctx.Err() != nil || !errors.Is(err, ErrConnection) {
			return errors.Join(err, ctx.Err())
		}
		if sizeOf(part) > before {
			failed = 0
		}
		if failed++; failed >= attempts {
			return err
		}
		select {
		case <-time.After(f.pause(failed)):
		case <-ctx.Done():
			return ctx.Err()
		}
	}
}

// attempt makes one request for the missing rest of part.
func (f fetcher) attempt(ctx context.Context, d download, part string, onBytes func(int64)) (err error) {
	have := sizeOf(part)
	if have == d.size {
		onBytes(have)
		return nil
	}
	if have > d.size {
		have = 0 // not ours; the server's answer overwrites it
	}
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	stalled := time.AfterFunc(f.stall, cancel)
	defer stalled.Stop()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, d.url, nil)
	if err != nil {
		return fmt.Errorf("download: %w", err)
	}
	if have > 0 {
		req.Header.Set("Range", fmt.Sprintf("bytes=%d-", have))
	}
	resp, err := f.http.Do(req)
	if err != nil {
		return fmt.Errorf("%w: %w", ErrConnection, err)
	}
	defer resp.Body.Close()
	flags := os.O_CREATE | os.O_WRONLY
	switch {
	case resp.StatusCode == http.StatusPartialContent && have > 0:
		flags |= os.O_APPEND
	case resp.StatusCode == http.StatusOK: // the whole file, also if a part was asked for
		flags |= os.O_TRUNC
		have = 0
	default:
		return fmt.Errorf("%w: HTTP %d", ErrConnection, resp.StatusCode)
	}
	out, err := os.OpenFile(part, flags, 0o600) //nolint:gosec // a path of this package
	if err != nil {
		return fmt.Errorf("save download: %w", err)
	}
	defer func() { err = errors.Join(err, diskError(out.Close())) }()
	onBytes(have)
	return copyBody(out, resp.Body, d.size-have, func(n int64) {
		stalled.Reset(f.stall)
		have += n
		onBytes(have)
	})
}

// copyBody copies exactly want bytes.
func copyBody(out io.Writer, body io.Reader, want int64, onRead func(n int64)) error {
	buf := make([]byte, 256<<10)
	for want > 0 {
		n, readErr := body.Read(buf[:min(int64(len(buf)), want)])
		if n > 0 {
			if _, err := out.Write(buf[:n]); err != nil {
				return diskError(err)
			}
			want -= int64(n)
			onRead(int64(n))
		}
		if readErr != nil && want > 0 {
			return fmt.Errorf("%w: %w", ErrConnection, readErr)
		}
	}
	return nil
}

// diskError adds ErrDiskFull to errors that mean that.
func diskError(err error) error {
	switch {
	case err == nil:
		return nil
	case isDiskFull(err):
		return fmt.Errorf("%w: %w", ErrDiskFull, err)
	default:
		return fmt.Errorf("save download: %w", err)
	}
}

func checksum(path string) (string, error) {
	in, err := os.Open(path) //nolint:gosec // a path of this package
	if err != nil {
		return "", fmt.Errorf("verify download: %w", err)
	}
	defer in.Close()
	h := sha256.New()
	if _, err := io.Copy(h, in); err != nil {
		return "", fmt.Errorf("verify download: %w", err)
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// sizeOf returns 0 for files that don't exist.
func sizeOf(path string) int64 {
	info, err := os.Stat(path)
	if err != nil {
		return 0
	}
	return info.Size()
}
