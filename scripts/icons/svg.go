package main

import (
	"encoding/hex"
	"encoding/xml"
	"errors"
	"fmt"
	"image/color"
	"io"
	"math"
	"strconv"
	"strings"
)

// drawing is an SVG image as shapes to paint in order.
type drawing struct {
	width, height float64 // of the viewBox, which starts at 0 0
	layers        []layer
}

// layer is one SVG element: closed polygons, in the image's coordinates,
// filled with one color by the nonzero rule.
type layer struct {
	polys [][]point
	color color.NRGBA
}

// style is what an element inherits from its group.
type style struct {
	fill, stroke string
	width        float64
	cap, join    string
	transform    affine
}

// parseSVG reads the few SVG elements the logo uses: groups, rectangles,
// circles and paths, filled or with round strokes.
func parseSVG(src string) (drawing, error) {
	var img drawing
	stack := []style{{fill: "#000000", stroke: "none", width: 1, cap: "butt", join: "miter", transform: identity}}
	dec := xml.NewDecoder(strings.NewReader(src))
	for {
		tok, err := dec.Token()
		if errors.Is(err, io.EOF) {
			return img, nil
		}
		if err != nil {
			return img, fmt.Errorf("read svg: %w", err)
		}
		switch t := tok.(type) {
		case xml.StartElement:
			attrs := attributes(t)
			st, err := inherit(stack[len(stack)-1], attrs)
			if err != nil {
				return img, err
			}
			stack = append(stack, st)
			if err := img.add(t.Name.Local, attrs, st); err != nil {
				return img, err
			}
		case xml.EndElement:
			stack = stack[:len(stack)-1]
		}
	}
}

func attributes(t xml.StartElement) map[string]string {
	attrs := make(map[string]string, len(t.Attr))
	for _, a := range t.Attr {
		attrs[a.Name.Local] = a.Value
	}
	return attrs
}

// inherit returns the style of an element with these attributes in a group
// with style st.
func inherit(st style, attrs map[string]string) (style, error) {
	for name, field := range map[string]*string{"fill": &st.fill, "stroke": &st.stroke, "stroke-linecap": &st.cap, "stroke-linejoin": &st.join} {
		if v, ok := attrs[name]; ok {
			*field = v
		}
	}
	if v, ok := attrs["stroke-width"]; ok {
		w, err := strconv.ParseFloat(v, 64)
		if err != nil {
			return st, fmt.Errorf("stroke-width %q: %w", v, err)
		}
		st.width = w
	}
	if v, ok := attrs["transform"]; ok {
		t, err := parseTransform(v)
		if err != nil {
			return st, err
		}
		st.transform = st.transform.then(t)
	}
	return st, nil
}

// add adds the layers of one element.
func (img *drawing) add(name string, attrs map[string]string, st style) error {
	num := func(key string) float64 {
		v, _ := strconv.ParseFloat(attrs[key], 64) // a missing number is 0, as in SVG
		return v
	}
	var paths []subpath
	switch name {
	case "svg":
		v, err := numbers(attrs["viewBox"])
		if err != nil || len(v) != 4 || v[0] != 0 || v[1] != 0 {
			return fmt.Errorf("svg viewBox %q isn't supported", attrs["viewBox"])
		}
		img.width, img.height = v[2], v[3]
		return nil
	case "g":
		return nil
	case "rect":
		paths = []subpath{roundedRect(num("x"), num("y"), num("width"), num("height"), num("rx"))}
	case "circle":
		paths = []subpath{circle(num("cx"), num("cy"), num("r"))}
	case "path":
		var err error
		if paths, err = parsePath(attrs["d"]); err != nil {
			return err
		}
	default:
		return fmt.Errorf("svg element %s isn't supported", name)
	}
	return img.paint(paths, st)
}

// paint adds the fill and then the stroke of an element's paths.
func (img *drawing) paint(paths []subpath, st style) error {
	if st.fill != "none" {
		c, err := parseColor(st.fill)
		if err != nil {
			return err
		}
		l := layer{color: c}
		for _, p := range paths {
			l.polys = append(l.polys, transformed(p.pts, st.transform))
		}
		img.layers = append(img.layers, l)
	}
	if st.stroke == "none" {
		return nil
	}
	if st.cap != "round" || st.join != "round" && hasJoins(paths) {
		return errors.New("only strokes with round caps and joins are supported")
	}
	c, err := parseColor(st.stroke)
	if err != nil {
		return err
	}
	l := layer{color: c}
	for _, p := range paths {
		for i := 1; i < len(p.pts); i++ {
			l.polys = append(l.polys, transformed(capsule(p.pts[i-1], p.pts[i], st.width/2), st.transform))
		}
	}
	img.layers = append(img.layers, l)
	return nil
}

// hasJoins reports whether any path has a corner, where lines join.
func hasJoins(paths []subpath) bool {
	for _, p := range paths {
		if len(p.pts) > 2 {
			return true
		}
	}
	return false
}

func transformed(pts []point, m affine) []point {
	out := make([]point, len(pts))
	for i, p := range pts {
		out[i] = m.apply(p)
	}
	return out
}

// capsule returns a line from a to b with round ends, r wide on each side:
// a stroke of one line with round caps. Strokes of lines joined this way
// have round joins.
func capsule(a, b point, r float64) []point {
	along := math.Atan2(b.y-a.y, b.x-a.x)
	const half = arcSteps / 2
	pts := make([]point, 0, 2*half+2)
	for _, end := range []struct {
		c     point
		start float64
	}{{b, along - math.Pi/2}, {a, along + math.Pi/2}} {
		for i := 0; i <= half; i++ {
			s, c := math.Sincos(end.start + math.Pi*float64(i)/half)
			pts = append(pts, point{end.c.x + r*c, end.c.y + r*s})
		}
	}
	return pts
}

// circle returns a circle as a closed path, clockwise like SVG draws it.
func circle(cx, cy, r float64) subpath {
	pts := make([]point, 0, arcSteps+1)
	for i := 0; i <= arcSteps; i++ {
		s, c := math.Sincos(2 * math.Pi * float64(i) / arcSteps)
		pts = append(pts, point{cx + r*c, cy + r*s})
	}
	return subpath{pts: pts, closed: true}
}

// roundedRect returns a rectangle with round corners of radius r as a closed
// path.
func roundedRect(x, y, w, h, r float64) subpath {
	r = math.Min(r, math.Min(w, h)/2)
	corner := func(from, to point) []point { return arc(from, r, r, 0, false, true, to) }
	pts := []point{{x + r, y}, {x + w - r, y}}
	pts = append(pts, corner(point{x + w - r, y}, point{x + w, y + r})...)
	pts = append(pts, point{x + w, y + h - r})
	pts = append(pts, corner(point{x + w, y + h - r}, point{x + w - r, y + h})...)
	pts = append(pts, point{x + r, y + h})
	pts = append(pts, corner(point{x + r, y + h}, point{x, y + h - r})...)
	pts = append(pts, point{x, y + r})
	pts = append(pts, corner(point{x, y + r}, point{x + r, y})...)
	return subpath{pts: pts, closed: true}
}

// parseColor reads a color written #RRGGBB.
func parseColor(s string) (color.NRGBA, error) {
	if len(s) != 7 || s[0] != '#' {
		return color.NRGBA{}, fmt.Errorf("color %q isn't #RRGGBB", s)
	}
	v, err := hex.DecodeString(s[1:])
	if err != nil {
		return color.NRGBA{}, fmt.Errorf("color %q: %w", s, err)
	}
	return color.NRGBA{v[0], v[1], v[2], 0xFF}, nil
}
