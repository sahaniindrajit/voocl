// Command icons draws the app and tray icons: sound level bars that rise into
// a text cursor, because what you say becomes text where the cursor is. The
// app's window draws the same mark (frontend/src/components/mark.tsx). Run it
// from the repository root after changing the design:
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

// rect is a rectangle with round corners on a mark's grid.
type rect struct{ x, y, w, h, r float64 }

// glyph is a mark drawn on a square grid.
type glyph struct {
	grid  float64
	parts []rect
}

// mark is the large mark on a grid of 24 × 24: three bars of rising height
// with the same width as the cursor's stem, then the cursor, as tall as it
// gets. Its strokes are heavy enough to hold up at 32 pixels.
var mark = glyph{24, []rect{
	{0.8, 8.3, 3.4, 7.4, 1.7},
	{5.8, 5.8, 3.4, 12.4, 1.7},
	{10.8, 3.8, 3.4, 16.4, 1.7},
	{17.3, 1.3, 3.4, 21.4, 1.7},
	{15.3, 1.3, 7.4, 3.4, 1.7},
	{15.3, 19.3, 7.4, 3.4, 1.7},
}}

// tray is the mark for the notification area, made for 16 × 16 pixels: every
// edge is on a whole pixel, strokes are 2 pixels wide, and 2 pixels separate
// the bars from the cursor.
var tray = glyph{16, []rect{
	{0, 6, 2, 4, 0.75},
	{3, 5, 2, 6, 0.75},
	{6, 3, 2, 10, 0.75},
	{12, 1, 2, 14, 0.75},
	{10, 1, 6, 2, 0.75},
	{10, 13, 6, 2, 0.75},
}}

// recording is the tray mark while Voocl listens: white on a red tile, so
// listening is told apart by shape as well as by color, as the tile is at 32
// pixels. It's narrower than tray to leave the tile an edge.
var recording = glyph{16, []rect{
	{1, 6, 2, 4, 0.75},
	{4, 5, 2, 6, 0.75},
	{7, 4, 2, 8, 0.75},
	{12, 2, 2, 12, 0.75},
	{11, 2, 4, 2, 0.75},
	{11, 12, 4, 2, 0.75},
}}

const (
	tileMargin = 3.0 / 16
	appMargin  = 0.21
	tileRadius = 0.23
)

// samples is how many points per pixel and direction are tested, for smooth
// edges.
const samples = 8

var (
	ink   = color.NRGBA{0x1E, 0x1F, 0x24, 0xFF}
	paper = color.NRGBA{0xF3, 0xF4, 0xF6, 0xFF}
	white = color.NRGBA{0xFF, 0xFF, 0xFF, 0xFF}

	// The tile is a gentle gradient from top to bottom, about 5% in lightness.
	blue    = gradient{color.NRGBA{0x40, 0x6C, 0xED, 0xFF}, color.NRGBA{0x33, 0x5C, 0xDB, 0xFF}}
	redTile = gradient{color.NRGBA{0xE2, 0x45, 0x3A, 0xFF}, color.NRGBA{0xCF, 0x35, 0x29, 0xFF}}
)

// gradient is a tile's color, from top to bottom.
type gradient struct{ top, bottom color.NRGBA }

func (g gradient) at(y float64) color.NRGBA { return blend(g.top, g.bottom, y) }

func main() {
	files := []struct {
		path string
		img  image.Image
	}{
		{"desktop/icons/tray-dark.png", draw(64, tray, 0, ink, nil)},
		{"desktop/icons/tray-light.png", draw(64, tray, 0, paper, nil)},
		{"desktop/icons/tray-recording.png", draw(64, recording, 0, white, &redTile)},
		{"desktop/icons/tray-recording-mac.png", cutOut(64, tileMargin)},
		{"desktop/icons/tile.png", draw(64, mark, tileMargin, white, &blue)},
		{"desktop/icons/tile-recording.png", draw(64, mark, tileMargin, white, &redTile)},
		{"build/appicon.png", draw(1024, mark, appMargin, white, &blue)},
		{linuxIcon + ".png", draw(256, mark, appMargin, white, &blue)},
	}
	for _, f := range files {
		if err := save(f.path, f.img); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	}
	if err := os.WriteFile(filepath.FromSlash(linuxIcon+".svg"), []byte(vector(appMargin, white, blue)), 0o644); err != nil { //nolint:gosec // it's public
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

// linuxIcon is the icon's path without its type. Desktops find it by the app's
// ID.
const linuxIcon = "build/linux/io.github.sahaniindrajit.voocl"

// highlight is the light line along the top of the tile, as a share of its
// size, and how much white it adds. ringShare is the white of the fainter
// line around the whole tile, inside its edge.
const (
	highlight      = 1.0 / 96
	highlightShare = 0.18
	ringShare      = 0.1
)

// vector returns the app icon as an SVG image.
func vector(margin float64, bars color.NRGBA, tile gradient) string {
	const size = 256.0
	hex := func(c color.NRGBA) string { return fmt.Sprintf("#%02x%02x%02x", c.R, c.G, c.B) }
	rounded := func(x, y, width, height, radius float64) string {
		return fmt.Sprintf(`<rect x="%.5g" y="%.5g" width="%.5g" height="%.5g" rx="%.5g"/>`, x*size, y*size, width*size, height*size, radius*size)
	}
	var b strings.Builder
	fmt.Fprintf(&b, "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"%g\" height=\"%[1]g\" viewBox=\"0 0 %[1]g %[1]g\">\n", size)
	fmt.Fprintf(&b, "<defs><linearGradient id=\"t\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"%s\"/><stop offset=\"1\" stop-color=\"%s\"/></linearGradient>", hex(tile.top), hex(tile.bottom))
	b.WriteString("<clipPath id=\"c\">" + rounded(0, 0, 1, 1, tileRadius) + "</clipPath></defs>\n")
	fmt.Fprintf(&b, "<g fill=\"url(#t)\">%s</g>\n", rounded(0, 0, 1, 1, tileRadius))
	// The highlight: the tile minus itself moved down a little.
	fmt.Fprintf(&b, "<path clip-path=\"url(#c)\" fill=\"#fff\" fill-opacity=\"%g\" fill-rule=\"evenodd\" d=\"M0 0H%[2]gV%[2]gH0Z%[3]s\"/>\n",
		highlightShare, size, roundedPath(0, highlight*size, size, size, tileRadius*size))
	// The ring: the tile minus itself made a little smaller.
	in := highlight * size
	fmt.Fprintf(&b, "<path fill=\"#fff\" fill-opacity=\"%g\" fill-rule=\"evenodd\" d=\"%s%s\"/>\n",
		ringShare, roundedPath(0, 0, size, size, tileRadius*size), roundedPath(in, in, size-2*in, size-2*in, tileRadius*size-in))
	fmt.Fprintf(&b, "<g fill=\"%s\">\n", hex(bars))
	unit := (1 - 2*margin) / mark.grid
	for _, r := range mark.parts {
		b.WriteString(rounded(margin+r.x*unit, margin+r.y*unit, r.w*unit, r.h*unit, r.r*unit) + "\n")
	}
	b.WriteString("</g>\n</svg>\n")
	return b.String()
}

// roundedPath returns an SVG path of a rectangle with round corners.
func roundedPath(x, y, w, h, r float64) string {
	return fmt.Sprintf("M%.5g %.5gH%.5gA%.5g %.5g 0 0 1 %.5g %.5gV%.5gA%.5g %.5g 0 0 1 %.5g %.5gH%.5gA%.5g %.5g 0 0 1 %.5g %.5gV%.5gA%.5g %.5g 0 0 1 %.5g %.5gZ",
		x+r, y, x+w-r, r, r, x+w, y+r, y+h-r, r, r, x+w-r, y+h, x+r, r, r, x, y+h-r, y+r, r, r, x+r, y)
}

// draw returns a square icon. margin is the space around the mark as a share
// of size. With a tile, the icon is a rounded tile with a highlight on top.
func draw(size int, g glyph, margin float64, bars color.NRGBA, tile *gradient) image.Image {
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	for y := range size {
		for x := range size {
			c := cover(x, y, float64(size), g, margin)
			if tile == nil {
				img.SetNRGBA(x, y, color.NRGBA{bars.R, bars.G, bars.B, uint8(c.mark*255 + 0.5)})
				continue
			}
			bg := tile.at((float64(y) + 0.5) / float64(size))
			bg = blend(bg, white, c.highlight*highlightShare+c.ring*ringShare)
			px := blend(bg, bars, c.mark)
			px.A = uint8(c.tile*255 + 0.5)
			img.SetNRGBA(x, y, px)
		}
	}
	return img
}

// cutOut returns a tile with the mark cut out of it. Menu bar icons on macOS
// have one color, which macOS picks, so the filled icon shows that Voocl is
// listening.
func cutOut(size int, margin float64) image.Image {
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	for y := range size {
		for x := range size {
			c := cover(x, y, float64(size), mark, margin)
			img.SetNRGBA(x, y, color.NRGBA{ink.R, ink.G, ink.B, uint8(max(c.tile-c.mark, 0)*255 + 0.5)})
		}
	}
	return img
}

// coverage is how much of a pixel the mark, the tile, the tile's highlight
// and its ring cover.
type coverage struct{ mark, tile, highlight, ring float64 }

func cover(x, y int, size float64, g glyph, margin float64) coverage {
	var c coverage
	for sy := range samples {
		for sx := range samples {
			px := (float64(x) + (float64(sx)+0.5)/samples) / size
			py := (float64(y) + (float64(sy)+0.5)/samples) / size
			if inGlyph(px, py, g, margin) {
				c.mark++
			}
			if inRounded(px, py, 0, 0, 1, 1, tileRadius) {
				c.tile++
				if !inRounded(px, py, 0, highlight, 1, 1+highlight, tileRadius) {
					c.highlight++
				} else if !inRounded(px, py, highlight, highlight, 1-highlight, 1-highlight, tileRadius-highlight) {
					c.ring++
				}
			}
		}
	}
	n := float64(samples * samples)
	return coverage{c.mark / n, c.tile / n, c.highlight / n, c.ring / n}
}

func inGlyph(x, y float64, g glyph, margin float64) bool {
	unit := (1 - 2*margin) / g.grid
	u, v := (x-margin)/unit, (y-margin)/unit
	for _, r := range g.parts {
		if inRounded(u, v, r.x, r.y, r.x+r.w, r.y+r.h, r.r) {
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
