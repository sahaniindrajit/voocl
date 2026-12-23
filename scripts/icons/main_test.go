package main

import (
	"bytes"
	"encoding/binary"
	"image/color"
	"math"
	"testing"
)

func TestParseTransform(t *testing.T) {
	tests := []struct {
		in        string
		from, out point
	}{
		{"translate(10 20)", point{1, 2}, point{11, 22}},
		{"scale(2)", point{1, 2}, point{2, 4}},
		{"translate(10 20) scale(2)", point{1, 2}, point{12, 24}},
		{"matrix(-1 0 0 1 96 0)", point{10, 5}, point{86, 5}},
	}
	for _, tt := range tests {
		m, err := parseTransform(tt.in)
		if err != nil {
			t.Fatalf("parseTransform(%q): %v", tt.in, err)
		}
		if got := m.apply(tt.from); math.Abs(got.x-tt.out.x) > 1e-9 || math.Abs(got.y-tt.out.y) > 1e-9 {
			t.Errorf("parseTransform(%q) moves %v to %v, want %v", tt.in, tt.from, got, tt.out)
		}
	}
}

func TestArcStaysOnCircle(t *testing.T) {
	// The quote's top: a large arc of radius 16.5 around (71, 29).
	paths, err := parsePath("M54.5 29A16.5 16.5 0 1 1 87.5 29Z")
	if err != nil {
		t.Fatal(err)
	}
	pts := paths[0].pts
	if last := pts[len(pts)-1]; last != pts[0] || !paths[0].closed {
		t.Errorf("the path isn't closed: ends at %v", last)
	}
	for _, p := range pts {
		if r := math.Hypot(p.x-71, p.y-29); math.Abs(r-16.5) > 1e-9 {
			t.Fatalf("point %v is %g from the center, want 16.5", p, r)
		}
	}
}

func TestRender(t *testing.T) {
	green := color.NRGBA{0x0E, 0x5A, 0x46, 0xFF}
	red := color.NRGBA{0xD9, 0x2D, 0x20, 0xFF}
	recording, err := trayRecording()
	if err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name string
		svg  string
		x, y int
		want color.NRGBA
	}{
		{"corner", appIcon, 0, 0, color.NRGBA{}},
		{"tile", appIcon, 4, 32, green},
		{"quote", appIcon, 24, 22, color.NRGBA{0xFF, 0xFF, 0xFF, 0xFF}},
		{"recording dot", recording, 57, 56, red},
		{"tray background", recording, 32, 4, color.NRGBA{}},
	}
	for _, tt := range tests {
		d, err := parseSVG(tt.svg)
		if err != nil {
			t.Fatalf("%s: %v", tt.name, err)
		}
		if got := d.render(64, 64).NRGBAAt(tt.x, tt.y); got != tt.want {
			t.Errorf("%s: pixel %d,%d is %v, want %v", tt.name, tt.x, tt.y, got, tt.want)
		}
	}
}

// TestShapesApart checks that no pixel is shared by two shapes, at the sizes
// the icons are made.
func TestShapesApart(t *testing.T) {
	recording, err := trayRecording()
	if err != nil {
		t.Fatal(err)
	}
	for _, tt := range []struct {
		svg   string
		tiled bool
	}{{appIcon, true}, {smallIcon, true}, {recording, false}} {
		d, err := parseSVG(tt.svg)
		if err != nil {
			t.Fatal(err)
		}
		shapes := d.layers
		if tt.tiled {
			shapes = shapes[1:] // the tile is under both
		}
		masks := make([]mask, len(shapes))
		for i, l := range shapes {
			masks[i] = d.coverage(l.polys, 64, 64)
		}
		for i := range masks {
			for j := i + 1; j < len(masks); j++ {
				for p := range masks[i].cover {
					if masks[i].cover[p] > 0 && masks[j].cover[p] > 0 {
						t.Fatalf("shapes %d and %d share pixel %d,%d", i, j, p%64, p/64)
					}
				}
			}
		}
	}
}

func TestIco(t *testing.T) {
	d, err := parseSVG(smallIcon)
	if err != nil {
		t.Fatal(err)
	}
	data, err := ico([]icoEntry{{16, d.render(16, 16)}, {256, d.render(256, 256)}})
	if err != nil {
		t.Fatal(err)
	}
	var head struct{ Reserved, Type, Count uint16 }
	if err := binary.Read(bytes.NewReader(data), binary.LittleEndian, &head); err != nil {
		t.Fatal(err)
	}
	if head.Type != 1 || head.Count != 2 {
		t.Errorf("header = %+v, want an icon with 2 images", head)
	}
	if data[6] != 16 || data[6+16] != 0 {
		t.Errorf("widths = %d, %d, want 16 and 0 (256)", data[6], data[6+16])
	}
	offset := binary.LittleEndian.Uint32(data[6+12:])
	if !bytes.HasPrefix(data[offset:], []byte("\x89PNG")) {
		t.Error("the first image isn't a PNG")
	}
}
