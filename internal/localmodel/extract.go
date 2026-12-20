package localmodel

import (
	"archive/tar"
	"compress/bzip2"
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
)

// extract writes the wanted files of a .tar.bz2 archive into dir, whatever
// folder they are in within the archive.
func extract(ctx context.Context, archivePath, dir string, want map[string]int64) error {
	in, err := os.Open(archivePath) //nolint:gosec // a path of this package
	if err != nil {
		return fmt.Errorf("unpack: %w", err)
	}
	defer in.Close()
	found := 0
	for r := tar.NewReader(bzip2.NewReader(in)); found < len(want); {
		if err := ctx.Err(); err != nil {
			return err
		}
		head, err := r.Next()
		if errors.Is(err, io.EOF) {
			return errors.New("unpack: a file is missing in the archive")
		}
		if err != nil {
			return fmt.Errorf("unpack: %w", err)
		}
		name := path.Base(head.Name)
		size, ok := want[name]
		if !ok || head.Typeflag != tar.TypeReg {
			continue
		}
		if head.Size != size {
			return fmt.Errorf("unpack: %s has an unexpected size", name)
		}
		if err := writeFile(filepath.Join(dir, name), r, size); err != nil {
			return err
		}
		found++
	}
	return nil
}

// writeFile writes to a temporary file first, so a file with its final name is
// always complete.
func writeFile(to string, from io.Reader, size int64) error {
	out, err := os.Create(to + ".part") //nolint:gosec // a path of this package
	if err != nil {
		return fmt.Errorf("unpack: %w", err)
	}
	_, err = io.CopyN(out, from, size)
	if err = errors.Join(err, out.Close()); err != nil {
		return fmt.Errorf("unpack: %w", diskError(err))
	}
	return os.Rename(to+".part", to)
}
