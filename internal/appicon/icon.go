package appicon

import (
	"bytes"
	"errors"
	"fmt"
	"image"
	"image/png"
	"net/http"

	"golang.org/x/image/draw"
)

// Size is the width and height of the icons in pixels. The window shows them
// at up to 32, on screens with up to twice as many pixels.
const Size = 64

// maxBytes is the most an icon's file may have.
const maxBytes = 1 << 20

// ErrNone is returned for programs without an icon.
var ErrNone = errors.New("no icon")

// Tone says what an icon is drawn in, if that's hard to see on some
// backgrounds.
type Tone string

// Tones.
const (
	Mixed Tone = ""
	Dark  Tone = "dark"  // nearly all black
	Light Tone = "light" // nearly all white
)

// Icon is a small picture for an app.
type Icon struct {
	// Data is a PNG or SVG file.
	Data []byte
	Tone Tone
}

// Type is the media type of Data.
func (i Icon) Type() string {
	if isPNG(i.Data) {
		return "image/png"
	}
	return "image/svg+xml"
}

func isPNG(data []byte) bool { return http.DetectContentType(data) == "image/png" }

// decodePNG reads a PNG file of a sensible size.
func decodePNG(data []byte) (image.Image, error) {
	const most = 1024
	c, err := png.DecodeConfig(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("read png: %w", err)
	}
	if c.Width > most || c.Height > most || c.Width == 0 || c.Height == 0 {
		return nil, fmt.Errorf("read png: %d by %d pixels", c.Width, c.Height)
	}
	img, err := png.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("read png: %w", err)
	}
	return img, nil
}

// encode returns img as a PNG file, made smaller if it's larger than Size.
func encode(img image.Image) ([]byte, error) {
	b := img.Bounds()
	if largest := max(b.Dx(), b.Dy()); largest > Size {
		small := image.NewNRGBA(image.Rect(0, 0, max(b.Dx()*Size/largest, 1), max(b.Dy()*Size/largest, 1)))
		draw.CatmullRom.Scale(small, small.Bounds(), img, b, draw.Src, nil)
		img = small
	}
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		return nil, fmt.Errorf("write png: %w", err)
	}
	return out.Bytes(), nil
}

// FromPNG returns a PNG file that's at most Size pixels wide and high.
func FromPNG(data []byte) ([]byte, error) {
	img, err := decodePNG(data)
	if err != nil {
		return nil, err
	}
	return encode(img)
}

// toneOf looks at the visible pixels.
func toneOf(img image.Image) Tone {
	seen, dark, light := 0, 0, 0
	b := img.Bounds()
	for y := b.Min.Y; y < b.Max.Y; y++ {
		for x := b.Min.X; x < b.Max.X; x++ {
			r, g, b, a := img.At(x, y).RGBA()
			if a < 0x8000 {
				continue
			}
			seen++
			if max(r, g, b) < a/4 {
				dark++
			}
			if min(r, g, b) > a/8*7 {
				light++
			}
		}
	}
	const nearlyAll = 97 // percent
	switch {
	case seen == 0:
		return Mixed
	case dark*100 >= seen*nearlyAll:
		return Dark
	case light*100 >= seen*nearlyAll:
		return Light
	}
	return Mixed
}
