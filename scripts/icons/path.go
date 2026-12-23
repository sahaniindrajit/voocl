package main

import (
	"fmt"
	"strconv"
	"strings"
)

// subpath is a run of straight lines; closed ones end where they start.
type subpath struct {
	pts    []point
	closed bool
}

// argCount is how many numbers each supported path command takes. Only
// absolute commands are supported, which is what the logo uses.
var argCount = map[byte]int{'M': 2, 'L': 2, 'H': 1, 'V': 1, 'C': 6, 'A': 7, 'Z': 0}

// parsePath reads SVG path data and turns its curves into straight lines.
func parsePath(d string) ([]subpath, error) {
	tokens, err := pathTokens(d)
	if err != nil {
		return nil, err
	}
	var (
		paths []subpath
		cur   *subpath
		pos   point
		cmd   byte
	)
	for i := 0; i < len(tokens); {
		if t := tokens[i]; t.cmd != 0 {
			cmd = t.cmd
			i++
		} else if cmd == 'M' {
			cmd = 'L' // numbers after a move are lines
		}
		if _, ok := argCount[cmd]; !ok {
			return nil, fmt.Errorf("path %q: command %q isn't supported", d, cmd)
		}
		n := argCount[cmd]
		if i+n > len(tokens) {
			return nil, fmt.Errorf("path %q: %c needs %d numbers", d, cmd, n)
		}
		v := make([]float64, n)
		for j := range n {
			if tokens[i+j].cmd != 0 {
				return nil, fmt.Errorf("path %q: %c needs %d numbers", d, cmd, n)
			}
			v[j] = tokens[i+j].num
		}
		i += n
		if cmd == 'M' {
			paths = append(paths, subpath{pts: []point{{v[0], v[1]}}})
			cur, pos = &paths[len(paths)-1], point{v[0], v[1]}
			continue
		}
		if cur == nil {
			return nil, fmt.Errorf("path %q: must start with M", d)
		}
		cur.pts = append(cur.pts, segment(cmd, pos, v, cur)...)
		pos = cur.pts[len(cur.pts)-1]
	}
	return paths, nil
}

// segment returns the points that one command adds after pos.
func segment(cmd byte, pos point, v []float64, cur *subpath) []point {
	switch cmd {
	case 'L':
		return []point{{v[0], v[1]}}
	case 'H':
		return []point{{v[0], pos.y}}
	case 'V':
		return []point{{pos.x, v[0]}}
	case 'C':
		return cubic(pos, point{v[0], v[1]}, point{v[2], v[3]}, point{v[4], v[5]})
	case 'A':
		return arc(pos, v[0], v[1], v[2], v[3] != 0, v[4] != 0, point{v[5], v[6]})
	default: // Z
		cur.closed = true
		return []point{cur.pts[0]}
	}
}

// token is a command letter or a number of path data.
type token struct {
	cmd byte
	num float64
}

func pathTokens(d string) ([]token, error) {
	var tokens []token
	for i := 0; i < len(d); {
		c := d[i]
		switch {
		case c == ' ' || c == ',' || c == '\n' || c == '\t':
			i++
		case (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z'):
			tokens = append(tokens, token{cmd: c})
			i++
		default:
			j := numberEnd(d, i)
			n, err := strconv.ParseFloat(d[i:j], 64)
			if err != nil {
				return nil, fmt.Errorf("path %q: %w", d, err)
			}
			tokens = append(tokens, token{num: n})
			i = j
		}
	}
	return tokens, nil
}

// numberEnd returns where the number that starts at i ends: a sign, digits
// with at most one point, and an exponent.
func numberEnd(d string, i int) int {
	j := i
	if j < len(d) && (d[j] == '-' || d[j] == '+') {
		j++
	}
	dot := false
	for j < len(d) && (d[j] >= '0' && d[j] <= '9' || d[j] == '.' && !dot) {
		dot = dot || d[j] == '.'
		j++
	}
	if j < len(d) && (d[j] == 'e' || d[j] == 'E') && j+1 < len(d) && strings.ContainsRune("+-0123456789", rune(d[j+1])) {
		j += 2
		for j < len(d) && d[j] >= '0' && d[j] <= '9' {
			j++
		}
	}
	return max(j, i+1)
}
