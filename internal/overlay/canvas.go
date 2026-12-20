package overlay

import (
	_ "embed" // for the font
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"math"

	"golang.org/x/image/font"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/math/fixed"
	"golang.org/x/image/vector"
)

// fontData is Atkinson Hyperlegible Next Medium, Latin subset (OFL, see
// font/LICENSE).
//
//go:embed font/atkinson-hyperlegible-next-500.ttf
var fontData []byte

const fontSize = 13.5 // logical pixels

// canvas draws shapes and text in logical pixels onto an image that is scale
// times larger.
type canvas struct {
	img    *image.RGBA
	scale  float32
	raster *vector.Rasterizer
	area   image.Rectangle // the part of img the current path covers
	face   font.Face

	// backdrop is a finished pill without content, reused while its size
	// doesn't change.
	backdrop      *image.RGBA
	backdropWidth float32
}

func newCanvas(scale float32) (*canvas, error) {
	f, err := opentype.Parse(fontData)
	if err != nil {
		return nil, fmt.Errorf("parse font: %w", err)
	}
	face, err := opentype.NewFace(f, &opentype.FaceOptions{Size: float64(fontSize * scale), DPI: 72, Hinting: font.HintingNone})
	if err != nil {
		return nil, fmt.Errorf("load font: %w", err)
	}
	w, h := int(math.Ceil(float64(canvasWidth*scale))), int(math.Ceil(float64(canvasHeight*scale)))
	return &canvas{
		img:    image.NewRGBA(image.Rect(0, 0, w, h)),
		scale:  scale,
		raster: vector.NewRasterizer(w, h),
		face:   face,

		backdrop: image.NewRGBA(image.Rect(0, 0, w, h)),
	}, nil
}

func (c *canvas) clear() { clear(c.img.Pix) }

// rect is a rectangle in logical pixels.
type rect struct{ x, y, w, h float32 }

func (r rect) contains(x, y float32) bool {
	return x >= r.x && x < r.x+r.w && y >= r.y && y < r.y+r.h
}

func (r rect) inset(d float32) rect { return rect{r.x + d, r.y + d, r.w - 2*d, r.h - 2*d} }

// fade returns col with its opacity multiplied by a.
func fade(col color.NRGBA, a float32) color.NRGBA {
	col.A = uint8(float32(col.A) * min(max(a, 0), 1))
	return col
}

// begin starts a path inside r, a rectangle in image pixels. Only that part of
// the image is rasterized, which keeps small shapes cheap.
func (c *canvas) begin(x0, y0, x1, y1 float32) {
	c.area = image.Rect(
		int(math.Floor(float64(x0))), int(math.Floor(float64(y0))),
		int(math.Ceil(float64(x1))), int(math.Ceil(float64(y1))),
	)
	c.raster.Reset(c.area.Dx(), c.area.Dy())
}

// local converts image pixels to the path's coordinates.
func (c *canvas) local(x, y float32) (px, py float32) {
	return x - float32(c.area.Min.X), y - float32(c.area.Min.Y)
}

func (c *canvas) paint(col color.NRGBA) {
	if col.A > 0 {
		c.raster.DrawOp = draw.Over
		c.raster.Draw(c.img, c.area, image.NewUniform(col), image.Point{})
	}
}

// kappa places Bézier control points so four curves make a circle.
const kappa = 0.5522848

// roundRect fills a rectangle with rounded corners.
func (c *canvas) roundRect(r rect, radius float32, col color.NRGBA) {
	if r.w <= 0 || r.h <= 0 || col.A == 0 {
		return
	}
	s := c.scale
	c.begin(r.x*s, r.y*s, (r.x+r.w)*s, (r.y+r.h)*s)
	x0, y0 := c.local(r.x*s, r.y*s)
	x1, y1 := c.local((r.x+r.w)*s, (r.y+r.h)*s)
	q := min(radius*s, (x1-x0)/2, (y1-y0)/2)
	k := q * (1 - kappa)
	z := c.raster
	z.MoveTo(x0+q, y0)
	z.LineTo(x1-q, y0)
	z.CubeTo(x1-k, y0, x1, y0+k, x1, y0+q)
	z.LineTo(x1, y1-q)
	z.CubeTo(x1, y1-k, x1-k, y1, x1-q, y1)
	z.LineTo(x0+q, y1)
	z.CubeTo(x0+k, y1, x0, y1-k, x0, y1-q)
	z.LineTo(x0, y0+q)
	z.CubeTo(x0, y0+k, x0+k, y0, x0+q, y0)
	z.ClosePath()
	c.paint(col)
}

// circle fills a circle around (x, y).
func (c *canvas) circle(x, y, radius float32, col color.NRGBA) {
	c.roundRect(rect{x - radius, y - radius, 2 * radius, 2 * radius}, radius, col)
}

// line draws a straight stroke with flat ends.
func (c *canvas) line(x0, y0, x1, y1, width float32, col color.NRGBA) {
	dx, dy := x1-x0, y1-y0
	length := float32(math.Hypot(float64(dx), float64(dy)))
	if length == 0 || col.A == 0 {
		return
	}
	s := c.scale
	nx, ny := -dy/length*width/2, dx/length*width/2
	c.begin((min(x0, x1)-width)*s, (min(y0, y1)-width)*s, (max(x0, x1)+width)*s, (max(y0, y1)+width)*s)
	z := c.raster
	z.MoveTo(c.local((x0+nx)*s, (y0+ny)*s))
	z.LineTo(c.local((x1+nx)*s, (y1+ny)*s))
	z.LineTo(c.local((x1-nx)*s, (y1-ny)*s))
	z.LineTo(c.local((x0-nx)*s, (y0-ny)*s))
	z.ClosePath()
	c.paint(col)
}

// textWidth returns the width of text in logical pixels.
func (c *canvas) textWidth(text string) float32 {
	return float32(font.MeasureString(c.face, text)) / 64 / c.scale
}

// text draws text starting at x, vertically centered on y.
func (c *canvas) text(text string, x, y float32, col color.NRGBA) {
	capHeight := float32(c.face.Metrics().CapHeight) / 64
	d := font.Drawer{
		Dst:  c.img,
		Src:  image.NewUniform(col),
		Face: c.face,
		Dot: fixed.Point26_6{
			X: fixed.Int26_6(x * c.scale * 64),
			Y: fixed.I(int(math.Round(float64(y*c.scale + capHeight/2)))),
		},
	}
	d.DrawString(text)
}

// ellipsize shortens text to fit width.
func (c *canvas) ellipsize(text string, width float32) string {
	if c.textWidth(text) <= width {
		return text
	}
	r := []rune(text)
	for len(r) > 0 && c.textWidth(string(r)+"…") > width {
		r = r[:len(r)-1]
	}
	return string(r) + "…"
}
