// Command icons draws the app and tray icons: five sound level bars that hang
// from one line and form a V. Run it from the repository root after changing
// the design:
//
//	go run ./scripts/icons
package main

import (
	"fmt"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
)

// lengths are the bars from left to right, as a share of the longest one.
var lengths = []float64{0.36, 0.68, 1, 0.68, 0.36}

// gap is the space between two bars as a share of a bar's width. With it and
// trayMargin, the bars cover whole pixels at 16 × 16, the usual tray size.
const (
	gap        = 0.5
	trayMargin = 1.0 / 16
	tileMargin = 3.0 / 16
	tileRadius = 0.22
)

// samples is how many points per pixel and direction are tested, for smooth
// edges.
const samples = 8

var (
	ink   = color.NRGBA{0x1E, 0x26, 0x20, 0xFF}
	paper = color.NRGBA{0xF2, 0xF5, 0xF0, 0xFF}
	red   = color.NRGBA{0xD9, 0x2D, 0x20, 0xFF}
	green = color.NRGBA{0x17, 0x4A, 0x33, 0xFF}
)

func main() {
	files := []struct {
		path string
		img  image.Image
	}{
		{"desktop/icons/tray-dark.png", draw(64, trayMargin, ink, nil)},
		{"desktop/icons/tray-light.png", draw(64, trayMargin, paper, nil)},
		{"desktop/icons/tray-recording.png", draw(64, trayMargin, red, nil)},
		{"desktop/icons/tray-recording-mac.png", cutOut(64, tileMargin)},
		{"desktop/icons/tile.png", draw(64, tileMargin, paper, &green)},
		{"desktop/icons/tile-recording.png", draw(64, tileMargin, paper, &red)},
		{"build/appicon.png", draw(1024, 0.23, paper, &green)},
		{linuxIcon + ".png", draw(256, 0.23, paper, &green)},
	}
	for _, f := range files {
		if err := save(f.path, f.img); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	}
	if err := os.WriteFile(filepath.FromSlash(linuxIcon+".svg"), []byte(vector(0.23, paper, green)), 0o644); err != nil { //nolint:gosec // it's public
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// linuxIcon is the icon's path without its type. Desktops find it by the app's
// ID.
const linuxIcon = "build/linux/io.github.sahaniindrajit.voocl"

// vector returns the icon with a background as an SVG image.
func vector(margin float64, bars, background color.NRGBA) string {
	const size = 256.0
	hex := func(c color.NRGBA) string { return fmt.Sprintf("#%02x%02x%02x", c.R, c.G, c.B) }
	rounded := func(x, y, width, height, radius float64) string {
		return fmt.Sprintf(`<rect x="%.5g" y="%.5g" width="%.5g" height="%.5g" rx="%.5g"/>`, x*size, y*size, width*size, height*size, radius*size)
	}
	var b strings.Builder
	fmt.Fprintf(&b, "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%g\" height=\"%[1]g\" viewBox=\"0 0 %[1]g %[1]g\">\n", size)
	fmt.Fprintf(&b, "<g fill=\"%s\">%s</g>\n<g fill=\"%s\">\n", hex(background), rounded(0, 0, 1, 1, tileRadius), hex(bars))
	width, span := barWidth(margin), 1-2*margin
	for i, length := range lengths {
		b.WriteString(rounded(margin+float64(i)*width*(1+gap), margin, width, span*length, width/2) + "\n")
	}
	b.WriteString("</g>\n</svg>\n")
	return b.String()
}

// barWidth returns the width of one bar as a share of the icon's size.
func barWidth(margin float64) float64 {
	n := float64(len(lengths))
	return (1 - 2*margin) / (n + (n-1)*gap)
}

// draw returns a square icon. margin is the space around the bars as a share
// of size. With a background, the icon is a rounded tile.
func draw(size int, margin float64, bars color.NRGBA, background *color.NRGBA) image.Image {
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	for y := range size {
		for x := range size {
			inBars, inTile := coverage(x, y, float64(size), margin)
			c := color.NRGBA{bars.R, bars.G, bars.B, uint8(inBars*255 + 0.5)}
			if background != nil {
				c = blend(*background, bars, inBars)
				c.A = uint8(inTile*255 + 0.5)
			}
			img.SetNRGBA(x, y, c)
		}
	}
	return img
}

// cutOut returns a tile with the bars cut out of it. Menu bar icons on macOS
// have one color, which macOS picks, so the filled icon shows that Voocl is
// listening.
func cutOut(size int, margin float64) image.Image {
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	for y := range size {
		for x := range size {
			inBars, inTile := coverage(x, y, float64(size), margin)
			img.SetNRGBA(x, y, color.NRGBA{ink.R, ink.G, ink.B, uint8(max(inTile-inBars, 0)*255 + 0.5)})
		}
	}
	return img
}

// coverage returns how much of a pixel the bars and the tile cover.
func coverage(x, y int, size, margin float64) (bars, tile float64) {
	for sy := range samples {
		for sx := range samples {
			px := (float64(x) + (float64(sx)+0.5)/samples) / size
			py := (float64(y) + (float64(sy)+0.5)/samples) / size
			if inBars(px, py, margin) {
				bars++
			}
			if inRounded(px, py, 0, 0, 1, 1, tileRadius) {
				tile++
			}
		}
	}
	return bars / (samples * samples), tile / (samples * samples)
}

func inBars(x, y, margin float64) bool {
	span := 1 - 2*margin
	width := barWidth(margin)
	for i, length := range lengths {
		left := margin + float64(i)*width*(1+gap)
		if inRounded(x, y, left, margin, left+width, margin+span*length, width/2) {
			return true
		}
	}
	return false
}

// inRounded reports whether a point is in a rectangle with round corners.
func inRounded(x, y, left, top, right, bottom, radius float64) bool {
	if x < left || x > right || y < top || y > bottom {
		return false
	}
	dx := max(left+radius-x, 0, x-(right-radius))
	dy := max(top+radius-y, 0, y-(bottom-radius))
	return dx*dx+dy*dy <= radius*radius
}

func blend(a, b color.NRGBA, share float64) color.NRGBA {
	mix := func(p, q uint8) uint8 { return uint8(float64(p)*(1-share) + float64(q)*share + 0.5) }
	return color.NRGBA{mix(a.R, b.R), mix(a.G, b.G), mix(a.B, b.B), 0xFF}
}

func save(path string, img image.Image) error {
	f, err := os.Create(filepath.FromSlash(path))
	if err != nil {
		return err
	}
	if err := png.Encode(f, img); err != nil {
		_ = f.Close() // the first error matters
		return err
	}
	return f.Close()
}
