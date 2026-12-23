package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"image"
	"image/png"
)

// icoEntry is one size in a Windows icon file.
type icoEntry struct {
	size int
	img  image.Image
}

// ico returns a Windows icon file holding each image as PNG, which Windows
// reads since Vista.
func ico(entries []icoEntry) ([]byte, error) {
	if len(entries) > 255 {
		return nil, fmt.Errorf("icon with %d images: too many", len(entries))
	}
	var header, data bytes.Buffer
	head := []uint16{0, 1, uint16(len(entries))} //nolint:gosec // checked above. Reserved, icon, count
	if err := binary.Write(&header, binary.LittleEndian, head); err != nil {
		return nil, fmt.Errorf("write icon header: %w", err)
	}
	offset := 6 + 16*len(entries)
	for _, e := range entries {
		if e.size < 1 || e.size > 256 {
			return nil, fmt.Errorf("icon size %d: must be 1 to 256", e.size)
		}
		start := data.Len()
		if err := png.Encode(&data, e.img); err != nil {
			return nil, fmt.Errorf("encode %d px icon: %w", e.size, err)
		}
		side := uint8(e.size % 256) // 0 means 256
		entry := struct {
			W, H, Colors, Reserved uint8
			Planes, Bits           uint16
			Bytes, Offset          uint32
		}{side, side, 0, 0, 1, 32, uint32(data.Len() - start), uint32(offset + start)} //nolint:gosec // icons are small
		if err := binary.Write(&header, binary.LittleEndian, entry); err != nil {
			return nil, fmt.Errorf("write icon entry: %w", err)
		}
	}
	return append(header.Bytes(), data.Bytes()...), nil
}
