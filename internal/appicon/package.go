package appicon

import (
	"bytes"
	"encoding/xml"
	"fmt"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"strings"
)

// manifest is the part of a store app's AppxManifest.xml that names its logos.
type manifest struct {
	Logo         string `xml:"Properties>Logo"`
	Applications []struct {
		Executable string `xml:"Executable,attr"`
		Visual     struct {
			Logo string `xml:"Square44x44Logo,attr"`
		} `xml:"VisualElements"`
	} `xml:"Applications>Application"`
}

// fromPackage returns the logo of a program from the Microsoft Store. Many have
// none in the program itself.
func fromPackage(program string) ([]byte, error) {
	dir := filepath.Dir(program)
	for range 4 { // the program can be in a folder of the package
		data, err := readFile(filepath.Join(dir, "AppxManifest.xml"))
		if err != nil {
			dir = filepath.Dir(dir)
			continue
		}
		var m manifest
		if err := xml.Unmarshal(data, &m); err != nil {
			return nil, fmt.Errorf("read app manifest: %w", err)
		}
		var logos []string
		for _, a := range m.Applications {
			if strings.EqualFold(filepath.Base(fromSlashes(a.Executable)), filepath.Base(program)) || len(m.Applications) == 1 {
				logos = append(logos, a.Visual.Logo)
			}
		}
		for _, logo := range append(logos, m.Logo) {
			if logo == "" {
				continue
			}
			if data := bestLogo(filepath.Join(dir, fromSlashes(logo))); data != nil {
				return FromPNG(data)
			}
		}
		return nil, ErrNone
	}
	return nil, ErrNone
}

// fromSlashes makes a path in a manifest, which has backslashes, one for this
// system.
func fromSlashes(path string) string {
	return filepath.FromSlash(strings.ReplaceAll(path, `\`, "/"))
}

// bestLogo returns the file for a logo that's just large enough. The manifest
// names "Logo.png", but the files are "Logo.scale-200.png" and
// "Logo.targetsize-48_altform-unplated.png". Unplated ones have no margin.
func bestLogo(logo string) []byte {
	ext := filepath.Ext(logo)
	base := strings.ToLower(strings.TrimSuffix(filepath.Base(logo), ext))
	files, err := os.ReadDir(filepath.Dir(logo))
	if err != nil {
		return nil
	}
	var best []byte
	bestScore := -1
	for _, f := range files {
		name := strings.ToLower(f.Name())
		if !strings.HasPrefix(name, base) || !strings.HasSuffix(name, ".png") || strings.Contains(name, "contrast") ||
			strings.Contains(name, "lightunplated") {
			continue
		}
		if rest := strings.TrimPrefix(name, base); rest[0] != '.' {
			continue // another logo, such as "LogoWide.png"
		}
		data, err := readFile(filepath.Join(filepath.Dir(logo), f.Name()))
		if err != nil {
			continue
		}
		c, err := png.DecodeConfig(bytes.NewReader(data))
		if err != nil {
			continue
		}
		score := min(c.Width, Size) * 1000
		if strings.Contains(name, "unplated") {
			score += 20_000
		}
		if score -= max(c.Width-Size, 0); score > bestScore {
			best, bestScore = data, score
		}
	}
	return best
}

// readFile reads a file that isn't too large for an icon.
func readFile(path string) ([]byte, error) {
	f, err := os.Open(path) //nolint:gosec // only a picture or its description is read from it
	if err != nil {
		return nil, fmt.Errorf("read icon: %w", err)
	}
	defer func() { _ = f.Close() }() // nothing was written
	data, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err != nil {
		return nil, fmt.Errorf("read icon: %w", err)
	}
	if len(data) > maxBytes {
		return nil, fmt.Errorf("read icon: %s is too large", filepath.Base(path))
	}
	return data, nil
}
