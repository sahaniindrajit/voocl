// Command icons renders the app and tray icons from the logo's SVG files in
// logo.go, using only the standard library. The window draws the same logo
// (frontend/src/components/mark.tsx). Run it from the repository root after
// changing the design:
//
//	go run ./scripts/icons
//
// The build also runs it with -ico, after wails3 generate icons has made the
// macOS icons from build/appicon.png, so the Windows icon keeps the small
// icon's thicker shapes at 16 to 24 pixels.
package main

import (
	"flag"
	"fmt"
	"image"
	"image/png"
	"os"
	"path/filepath"
)

// linuxIcon is the icon's path without its type. Desktops find it by the app's
// ID.
const linuxIcon = "build/linux/io.github.sahaniindrajit.voocl"

// windowsIcon is where the Windows icon goes.
const windowsIcon = "build/windows/icon.ico"

func main() {
	icoOnly := flag.String("ico", "", "write only the Windows icon, to this file")
	flag.Parse()
	var err error
	if *icoOnly != "" {
		err = writeIco(*icoOnly)
	} else {
		err = writeAll()
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// pngFile is an image to render and where it goes.
type pngFile struct {
	path string
	svg  func() (string, error)
	size int
	cut  bool // the tile with the shapes cut out, for the macOS menu bar
}

func fixed(s string) func() (string, error) { return func() (string, error) { return s, nil } }

var pngFiles = []pngFile{
	{"build/appicon.png", fixed(appIcon), 1024, false},
	{linuxIcon + ".png", fixed(appIcon), 256, false},
	{"desktop/icons/tile.png", fixed(smallIcon), 64, false},
	{"desktop/icons/tile-recording.png", tileRecording, 64, false},
	{"desktop/icons/tray-dark.png", fixed(trayIcon), 64, false}, // for a light taskbar
	{"desktop/icons/tray-light.png", func() (string, error) { return trayIn(trayPaper) }, 64, false},
	{"desktop/icons/tray-recording.png", trayRecording, 64, false},
	{"desktop/icons/tray-recording-mac.png", fixed(smallIcon), 64, true},
}

func writeAll() error {
	for _, f := range pngFiles {
		src, err := f.svg()
		if err != nil {
			return fmt.Errorf("%s: %w", f.path, err)
		}
		d, err := parseSVG(src)
		if err != nil {
			return fmt.Errorf("%s: %w", f.path, err)
		}
		var img image.Image
		if f.cut {
			ink, _ := parseColor(trayInk) // a constant that parses
			img = d.cutOut(f.size, ink)
		} else {
			img = d.render(f.size, f.size)
		}
		if err := savePNG(f.path, img); err != nil {
			return err
		}
	}
	if err := os.WriteFile(filepath.FromSlash(linuxIcon+".svg"), []byte(appIcon+"\n"), 0o644); err != nil { //nolint:gosec // it's public
		return fmt.Errorf("write linux svg: %w", err)
	}
	return writeIco(filepath.FromSlash(windowsIcon))
}

// icoSizes are the sizes in the Windows icon. Up to smallUpTo pixels they
// use the small icon.
var icoSizes = []int{16, 20, 24, 32, 48, 64, 128, 256}

const smallUpTo = 24

// writeIco writes the Windows icon to path.
func writeIco(path string) error {
	small, err := parseSVG(smallIcon)
	if err != nil {
		return fmt.Errorf("small icon: %w", err)
	}
	app, err := parseSVG(appIcon)
	if err != nil {
		return fmt.Errorf("app icon: %w", err)
	}
	entries := make([]icoEntry, 0, len(icoSizes))
	for _, s := range icoSizes {
		d := app
		if s <= smallUpTo {
			d = small
		}
		entries = append(entries, icoEntry{s, d.render(s, s)})
	}
	data, err := ico(entries)
	if err != nil {
		return err
	}
	if err := os.WriteFile(path, data, 0o644); err != nil { //nolint:gosec // it's public
		return fmt.Errorf("write %s: %w", path, err)
	}
	return nil
}

func savePNG(path string, img image.Image) error {
	f, err := os.Create(filepath.FromSlash(path))
	if err != nil {
		return fmt.Errorf("create %s: %w", path, err)
	}
	if err := png.Encode(f, img); err != nil {
		_ = f.Close() // the first error matters
		return fmt.Errorf("encode %s: %w", path, err)
	}
	if err := f.Close(); err != nil {
		return fmt.Errorf("close %s: %w", path, err)
	}
	return nil
}
