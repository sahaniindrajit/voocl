package appicon

import (
	"debug/pe"
	"encoding/binary"
	"errors"
	"fmt"
	"image"
	"image/color"
	"io"
	"os"
	"path/filepath"
)

// FromProgram returns the icon of a Windows program (.exe) as a PNG file. It
// reads the file itself, so it works anywhere.
func FromProgram(path string) ([]byte, error) {
	if data, err := fromPackage(path); err == nil {
		return data, nil
	}
	data, err := fromFile(path)
	if errors.Is(err, ErrNone) {
		// Windows keeps the icons of its own programs in a second file.
		if root := os.Getenv("SystemRoot"); root != "" {
			return fromFile(filepath.Join(root, "SystemResources", filepath.Base(path)+".mun"))
		}
	}
	return data, err
}

func fromFile(path string) ([]byte, error) {
	f, err := pe.Open(path)
	if err != nil {
		return nil, fmt.Errorf("read program: %w", err)
	}
	defer func() { _ = f.Close() }() // nothing was written
	s := f.Section(".rsrc")
	if s == nil {
		return nil, ErrNone
	}
	r := resources{section: s, base: s.VirtualAddress}
	groups, err := r.list(kindIconGroup)
	if err != nil {
		return nil, err
	}
	if len(groups) == 0 {
		return nil, ErrNone
	}
	// The first group is the one Windows shows for the program.
	group, err := r.read(groups[0])
	if err != nil {
		return nil, err
	}
	id, ok := bestImage(group)
	if !ok {
		return nil, ErrNone
	}
	icons, err := r.list(kindIcon)
	if err != nil {
		return nil, err
	}
	for _, i := range icons {
		if i.id != uint32(id) {
			continue
		}
		data, err := r.read(i)
		if err != nil {
			return nil, err
		}
		if isPNG(data) {
			return FromPNG(data)
		}
		img, err := decodeBitmap(data)
		if err != nil {
			return nil, err
		}
		return encode(img)
	}
	return nil, ErrNone
}

// Kinds of resources in a program.
const (
	kindIcon      = 3
	kindIconGroup = 14
)

// resources reads the .rsrc section: a tree of kinds, then names, then
// languages.
type resources struct {
	section io.ReaderAt
	base    uint32 // where the section is in memory; data is addressed by that
}

// resource is a piece of data in the section.
type resource struct {
	id   uint32 // or where its name is
	leaf uint32
}

// isFolder marks offsets that lead to another level of the tree.
const isFolder = 1 << 31

// entries returns what's in one level of the tree.
func (r resources) entries(at uint32) ([]resource, error) {
	const most = 4096
	head := make([]byte, 16)
	if _, err := r.section.ReadAt(head, int64(at)); err != nil {
		return nil, fmt.Errorf("read resources: %w", err)
	}
	n := int(binary.LittleEndian.Uint16(head[12:])) + int(binary.LittleEndian.Uint16(head[14:]))
	if n > most {
		return nil, fmt.Errorf("read resources: %d entries", n)
	}
	data := make([]byte, 8*n)
	if _, err := r.section.ReadAt(data, int64(at)+16); err != nil {
		return nil, fmt.Errorf("read resources: %w", err)
	}
	out := make([]resource, n)
	for i := range out {
		out[i] = resource{binary.LittleEndian.Uint32(data[8*i:]), binary.LittleEndian.Uint32(data[8*i+4:])}
	}
	return out, nil
}

// list returns the resources of a kind, each in its first language.
func (r resources) list(kind uint32) ([]resource, error) {
	kinds, err := r.entries(0)
	if err != nil {
		return nil, err
	}
	var out []resource
	for _, k := range kinds {
		if k.id != kind || k.leaf&isFolder == 0 {
			continue
		}
		names, err := r.entries(k.leaf &^ isFolder)
		if err != nil {
			return nil, err
		}
		for _, n := range names {
			if n.leaf&isFolder != 0 {
				languages, err := r.entries(n.leaf &^ isFolder)
				if err != nil {
					return nil, err
				}
				if len(languages) == 0 || languages[0].leaf&isFolder != 0 {
					continue
				}
				n.leaf = languages[0].leaf
			}
			out = append(out, n)
		}
	}
	return out, nil
}

// read returns the data of a resource.
func (r resources) read(res resource) ([]byte, error) {
	head := make([]byte, 8)
	if _, err := r.section.ReadAt(head, int64(res.leaf)); err != nil {
		return nil, fmt.Errorf("read resource: %w", err)
	}
	address, size := binary.LittleEndian.Uint32(head), binary.LittleEndian.Uint32(head[4:])
	if address < r.base || size > maxBytes {
		return nil, fmt.Errorf("read resource: %d bytes at %d", size, address)
	}
	data := make([]byte, size)
	if _, err := r.section.ReadAt(data, int64(address-r.base)); err != nil {
		return nil, fmt.Errorf("read resource: %w", err)
	}
	return data, nil
}

// bestImage chooses the image of an icon group that's just large enough, in
// the most colors, and returns its ID.
func bestImage(group []byte) (id uint16, ok bool) {
	const entry = 14
	bestSize, bestBits := 0, 0
	for at := 6; at+entry <= len(group); at += entry {
		size := int(group[at])
		if size == 0 {
			size = 256
		}
		bits := int(binary.LittleEndian.Uint16(group[at+6:]))
		better := size > bestSize
		if bestSize >= Size {
			better = size >= Size && size < bestSize
		}
		if better || size == bestSize && bits > bestBits {
			bestSize, bestBits = size, bits
			id, ok = binary.LittleEndian.Uint16(group[at+12:]), true
		}
	}
	return id, ok
}

// decodeBitmap reads an icon that's stored as a bitmap: a header, the colors of
// the palette, the image from bottom to top, and a mask with a bit for every
// pixel that's transparent.
func decodeBitmap(data []byte) (image.Image, error) {
	const header = 40
	if len(data) < header {
		return nil, errors.New("read icon: too short")
	}
	size := int(binary.LittleEndian.Uint32(data))
	width := int(int32(binary.LittleEndian.Uint32(data[4:])))      //nolint:gosec // it's signed in the file
	height := int(int32(binary.LittleEndian.Uint32(data[8:]))) / 2 //nolint:gosec // it's signed in the file
	bits := int(binary.LittleEndian.Uint16(data[14:]))
	used := int(binary.LittleEndian.Uint32(data[32:]))
	if width < 1 || width > 256 || height < 1 || height > 256 || size < header || size > len(data) {
		return nil, fmt.Errorf("read icon: %d by %d pixels", width, height)
	}
	switch bits {
	case 32, 24:
		used = 0
	case 8, 4, 1:
		if used <= 0 || used > 1<<bits {
			used = 1 << bits
		}
	default:
		return nil, fmt.Errorf("read icon: %d bits per pixel", bits)
	}
	line := func(bits int) int { return (width*bits + 31) / 32 * 4 }
	palette := data[size:]
	if len(palette) < 4*used+line(bits)*height {
		return nil, errors.New("read icon: too short")
	}
	pixels := palette[4*used:]
	mask := pixels[line(bits)*height:] // left out by some programs
	img := image.NewNRGBA(image.Rect(0, 0, width, height))
	visible := false
	for y := range height {
		row := pixels[(height-1-y)*line(bits):]
		for x := range width {
			c := color.NRGBA{A: 255}
			switch bits {
			case 32:
				c = color.NRGBA{row[4*x+2], row[4*x+1], row[4*x], row[4*x+3]}
			case 24:
				c.R, c.G, c.B = row[3*x+2], row[3*x+1], row[3*x]
			default:
				i := int(row[x*bits/8]>>(8-bits-x*bits%8)) & (1<<bits - 1)
				if i < used {
					c.R, c.G, c.B = palette[4*i+2], palette[4*i+1], palette[4*i]
				}
			}
			visible = visible || c.A > 0
			img.SetNRGBA(x, y, c)
		}
	}
	if bits == 32 && visible {
		return img, nil // the mask only repeats the alpha
	}
	for y := range height {
		for x := range width {
			at := (height-1-y)*line(1) + x/8
			c := img.NRGBAAt(x, y)
			c.A = 255
			if at < len(mask) && mask[at]>>(7-x%8)&1 == 1 {
				c = color.NRGBA{}
			}
			img.SetNRGBA(x, y, c)
		}
	}
	return img, nil
}
