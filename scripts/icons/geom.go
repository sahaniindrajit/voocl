package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

// point is a position in an image's coordinates.
type point struct{ x, y float64 }

// affine is an SVG transform matrix(a b c d e f): it moves (x, y) to
// (a·x + c·y + e, b·x + d·y + f).
type affine [6]float64

// identity is the transform that changes nothing.
var identity = affine{1, 0, 0, 1, 0, 0}

// then returns the transform that applies n first and m after it, as in
// transform="m n".
func (m affine) then(n affine) affine {
	return affine{
		m[0]*n[0] + m[2]*n[1],
		m[1]*n[0] + m[3]*n[1],
		m[0]*n[2] + m[2]*n[3],
		m[1]*n[2] + m[3]*n[3],
		m[0]*n[4] + m[2]*n[5] + m[4],
		m[1]*n[4] + m[3]*n[5] + m[5],
	}
}

func (m affine) apply(p point) point {
	return point{m[0]*p.x + m[2]*p.y + m[4], m[1]*p.x + m[3]*p.y + m[5]}
}

// parseTransform reads an SVG transform list made of translate, scale and
// matrix.
func parseTransform(s string) (affine, error) {
	m := identity
	rest := strings.TrimSpace(s)
	for rest != "" {
		name, args, ok := strings.Cut(rest, "(")
		if !ok {
			return m, fmt.Errorf("transform %q: missing (", s)
		}
		inner, after, ok := strings.Cut(args, ")")
		if !ok {
			return m, fmt.Errorf("transform %q: missing )", s)
		}
		v, err := numbers(inner)
		if err != nil {
			return m, fmt.Errorf("transform %q: %w", s, err)
		}
		t, err := transformOf(strings.TrimSpace(name), v)
		if err != nil {
			return m, fmt.Errorf("transform %q: %w", s, err)
		}
		m = m.then(t)
		rest = strings.TrimLeft(after, " ,")
	}
	return m, nil
}

func transformOf(name string, v []float64) (affine, error) {
	switch {
	case name == "translate" && len(v) == 1:
		return affine{1, 0, 0, 1, v[0], 0}, nil
	case name == "translate" && len(v) == 2:
		return affine{1, 0, 0, 1, v[0], v[1]}, nil
	case name == "scale" && len(v) == 1:
		return affine{v[0], 0, 0, v[0], 0, 0}, nil
	case name == "scale" && len(v) == 2:
		return affine{v[0], 0, 0, v[1], 0, 0}, nil
	case name == "matrix" && len(v) == 6:
		return affine(v), nil
	}
	return identity, fmt.Errorf("%s with %d numbers isn't supported", name, len(v))
}

// numbers reads numbers separated by spaces or commas.
func numbers(s string) ([]float64, error) {
	fields := strings.FieldsFunc(s, func(r rune) bool { return r == ' ' || r == ',' })
	v := make([]float64, 0, len(fields))
	for _, f := range fields {
		n, err := strconv.ParseFloat(f, 64)
		if err != nil {
			return nil, fmt.Errorf("read number: %w", err)
		}
		v = append(v, n)
	}
	return v, nil
}

// arcSteps is how many straight lines make up a full circle: at 1024 pixels
// they stay within a hundredth of a pixel of the curve.
const arcSteps = 512

// arc returns points along an SVG elliptical arc from p to (x, y), without p.
// It follows the SVG specification's conversion to a center and angles.
func arc(p point, rx, ry, rotation float64, large, sweep bool, end point) []point {
	if p == end {
		return nil
	}
	rx, ry = math.Abs(rx), math.Abs(ry)
	if rx == 0 || ry == 0 {
		return []point{end}
	}
	phi := rotation * math.Pi / 180
	sin, cos := math.Sincos(phi)
	dx, dy := (p.x-end.x)/2, (p.y-end.y)/2
	x1 := cos*dx + sin*dy
	y1 := -sin*dx + cos*dy
	// Radii too small to reach are scaled up until they do.
	if l := x1*x1/(rx*rx) + y1*y1/(ry*ry); l > 1 {
		rx, ry = rx*math.Sqrt(l), ry*math.Sqrt(l)
	}
	num := rx*rx*ry*ry - rx*rx*y1*y1 - ry*ry*x1*x1
	den := rx*rx*y1*y1 + ry*ry*x1*x1
	k := math.Sqrt(math.Max(num, 0) / den)
	if large == sweep {
		k = -k
	}
	cx1, cy1 := k*rx*y1/ry, -k*ry*x1/rx
	cx := cos*cx1 - sin*cy1 + (p.x+end.x)/2
	cy := sin*cx1 + cos*cy1 + (p.y+end.y)/2
	angle := func(ux, uy, vx, vy float64) float64 { return math.Atan2(ux*vy-uy*vx, ux*vx+uy*vy) }
	start := angle(1, 0, (x1-cx1)/rx, (y1-cy1)/ry)
	delta := angle((x1-cx1)/rx, (y1-cy1)/ry, (-x1-cx1)/rx, (-y1-cy1)/ry)
	if !sweep && delta > 0 {
		delta -= 2 * math.Pi
	} else if sweep && delta < 0 {
		delta += 2 * math.Pi
	}
	n := max(int(math.Ceil(math.Abs(delta)/(2*math.Pi)*arcSteps)), 4)
	pts := make([]point, 0, n)
	for i := 1; i < n; i++ {
		s, c := math.Sincos(start + delta*float64(i)/float64(n))
		pts = append(pts, point{cos*rx*c - sin*ry*s + cx, sin*rx*c + cos*ry*s + cy})
	}
	return append(pts, end) // exactly where the path says
}

// cubicSteps is how many straight lines make up a cubic Bézier curve.
const cubicSteps = 128

// cubic returns points along a cubic Bézier curve from p0, without p0.
func cubic(p0, p1, p2, p3 point) []point {
	pts := make([]point, 0, cubicSteps)
	for i := 1; i <= cubicSteps; i++ {
		t := float64(i) / cubicSteps
		u := 1 - t
		a, b, c, d := u*u*u, 3*u*u*t, 3*u*t*t, t*t*t
		pts = append(pts, point{a*p0.x + b*p1.x + c*p2.x + d*p3.x, a*p0.y + b*p1.y + c*p2.y + d*p3.y})
	}
	return pts
}
