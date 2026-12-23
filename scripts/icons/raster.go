package main

import (
	"image"
	"image/color"
	"slices"
)

// samples is how many points per pixel and direction are tested, for smooth
// edges: 8 × 8 gives 64 levels of coverage.
const samples = 8

// mask is how much of each pixel a shape covers, from 0 to 1.
type mask struct {
	w, h  int
	cover []float64
}

// coverage returns how much of each pixel the polygons cover, by the nonzero
// rule, when the drawing is w × h pixels.
func (d drawing) coverage(polys [][]point, w, h int) mask {
	m := mask{w, h, make([]float64, w*h)}
	sx, sy := float64(w)/d.width, float64(h)/d.height
	type crossing struct {
		x   float64
		dir int
	}
	var row []crossing
	for r := range h * samples {
		y := (float64(r) + 0.5) / samples / sy // the sample row in the drawing
		row = row[:0]
		for _, poly := range polys {
			for i := range poly {
				a, b := poly[i], poly[(i+1)%len(poly)]
				dir := 1
				if a.y > b.y {
					a, b, dir = b, a, -1
				}
				if y < a.y || y >= b.y {
					continue
				}
				x := a.x + (y-a.y)/(b.y-a.y)*(b.x-a.x)
				row = append(row, crossing{x * sx, dir})
			}
		}
		slices.SortFunc(row, func(p, q crossing) int {
			if p.x < q.x {
				return -1
			}
			if p.x > q.x {
				return 1
			}
			return 0
		})
		winding := 0
		for i, c := range row {
			winding += c.dir
			if winding == 0 || i+1 == len(row) {
				continue
			}
			m.fillSpan(r/samples, c.x, row[i+1].x)
		}
	}
	for i := range m.cover {
		m.cover[i] /= samples * samples
	}
	return m
}

// fillSpan counts the samples of pixel row y whose centers are between x0
// and x1.
func (m mask) fillSpan(y int, x0, x1 float64) {
	first := max(ceil(x0*samples-0.5), 0)
	last := min(ceil(x1*samples-0.5), m.w*samples) // not included
	for s := first; s < last; s++ {
		m.cover[y*m.w+s/samples]++
	}
}

func ceil(v float64) int {
	i := int(v)
	if float64(i) < v {
		i++
	}
	return i
}

// render paints the drawing's layers in order at w × h pixels.
func (d drawing) render(w, h int) *image.NRGBA {
	img := image.NewNRGBA(image.Rect(0, 0, w, h))
	for _, l := range d.layers {
		m := d.coverage(l.polys, w, h)
		for i, a := range m.cover {
			if a > 0 {
				over(img, i%w, i/w, l.color, a)
			}
		}
	}
	return img
}

// cutOut returns the drawing's first layer, a tile, with the other layers
// cut out of it, in one color. Shapes that don't overlap are cut out exactly.
func (d drawing) cutOut(size int, c color.NRGBA) *image.NRGBA {
	tile := d.coverage(d.layers[0].polys, size, size)
	for _, l := range d.layers[1:] {
		m := d.coverage(l.polys, size, size)
		for i, a := range m.cover {
			tile.cover[i] = max(tile.cover[i]-a, 0)
		}
	}
	img := image.NewNRGBA(image.Rect(0, 0, size, size))
	for i, a := range tile.cover {
		img.SetNRGBA(i%size, i/size, color.NRGBA{c.R, c.G, c.B, alpha(a)})
	}
	return img
}

// over paints color c with coverage a over the pixel at x, y.
func over(img *image.NRGBA, x, y int, c color.NRGBA, a float64) {
	dst := img.NRGBAAt(x, y)
	da := float64(dst.A) / 255
	oa := a + da*(1-a)
	mix := func(s, d uint8) uint8 {
		return uint8((float64(s)*a+float64(d)*da*(1-a))/oa + 0.5)
	}
	img.SetNRGBA(x, y, color.NRGBA{mix(c.R, dst.R), mix(c.G, dst.G), mix(c.B, dst.B), alpha(oa)})
}

func alpha(a float64) uint8 { return uint8(min(a, 1)*255 + 0.5) }
