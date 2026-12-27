package appicon

import (
	"bytes"
	"path/filepath"
)

// FromTheme returns an icon by the name a Linux desktop entry gives it, which
// can be a path too. dirs are the folders with installed programs.
func FromTheme(name string, dirs []string) ([]byte, error) {
	if name == "" {
		return nil, ErrNone
	}
	if filepath.IsAbs(name) {
		return pictureFile(name)
	}
	name = filepath.Base(name)
	for _, dir := range dirs {
		for _, size := range []string{"64x64", "96x96", "128x128", "scalable", "256x256", "512x512", "48x48", "32x32"} {
			for _, ext := range []string{".png", ".svg"} {
				if data, err := pictureFile(filepath.Join(dir, "icons", "hicolor", size, "apps", name+ext)); err == nil {
					return data, nil
				}
			}
		}
		for _, ext := range []string{".png", ".svg"} {
			if data, err := pictureFile(filepath.Join(dir, "pixmaps", name+ext)); err == nil {
				return data, nil
			}
		}
	}
	// KDE's own apps, such as Konsole, only have a picture in its theme.
	for _, dir := range dirs {
		for _, size := range []string{"64", "48"} {
			if data, err := pictureFile(filepath.Join(dir, "icons", "breeze", "apps", size, name+".svg")); err == nil {
				return data, nil
			}
		}
	}
	return nil, ErrNone
}

func pictureFile(path string) ([]byte, error) {
	data, err := readFile(path)
	if err != nil {
		return nil, err
	}
	if isPNG(data) {
		return FromPNG(data)
	}
	if bytes.Contains(data[:min(len(data), 4096)], []byte("<svg")) {
		return data, nil
	}
	return nil, ErrNone
}
