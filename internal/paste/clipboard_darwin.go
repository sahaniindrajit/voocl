package paste

/*
#include <stdlib.h>
#include "pasteboard_darwin.h"
*/
import "C"

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"
	"unsafe"
)

const (
	// maxSnapshot is the most clipboard data worth keeping.
	maxSnapshot = 128 << 20
	// saveBudget limits how long saving may delay a paste. Apps can make
	// their data only when it's asked for.
	saveBudget = 300 * time.Millisecond
)

// pasteboard is the general pasteboard: what macOS calls the clipboard.
type pasteboard struct{}

// pasteboardItem is one of the things on the clipboard, in several types.
type pasteboardItem []typedData

type typedData struct {
	kind string // a uniform type identifier, such as "public.html"
	data []byte
}

func (pasteboard) sequence() uint32 { return uint32(C.pbChangeCount()) }

func (pasteboard) text() (string, error) {
	s := C.pbText()
	if s == nil {
		return "", nil
	}
	defer C.free(unsafe.Pointer(s))
	return C.GoString(s), nil
}

func (pasteboard) setText(text string, temporary bool) error {
	s := C.CString(strings.ToValidUTF8(strings.ReplaceAll(text, "\x00", ""), "\uFFFD"))
	defer C.free(unsafe.Pointer(s))
	if C.pbSetText(s, C.bool(temporary)) < 0 {
		return errors.New("set clipboard text: macOS refused")
	}
	return nil
}

// save reads what's worth keeping, within saveBudget and maxSnapshot.
func (p pasteboard) save(ctx context.Context) (snapshot, error) {
	deadline := time.Now().Add(saveBudget)
	if d, ok := ctx.Deadline(); ok && d.Before(deadline) {
		deadline = d
	}
	var items []pasteboardItem
	size := 0
	for i := range int(C.pbItemCount()) {
		var item pasteboardItem
		for _, kind := range keptTypes(itemTypes(i)) {
			if time.Now().After(deadline) {
				return nil, errors.New("save clipboard: the app that copied is too slow")
			}
			data, ok, err := itemData(i, kind, maxSnapshot-size)
			if err != nil {
				return nil, fmt.Errorf("save clipboard: %w", err)
			}
			if !ok {
				continue
			}
			size += len(data)
			item = append(item, typedData{kind, data})
		}
		if len(item) > 0 {
			items = append(items, item)
		}
	}
	return items, nil
}

func itemTypes(i int) []string {
	s := C.pbTypes(C.int(i))
	if s == nil {
		return nil
	}
	defer C.free(unsafe.Pointer(s))
	return strings.Split(C.GoString(s), "\n")
}

// itemData returns an item's data of a type, if it has that type. More than
// limit bytes is an error, found before they're copied.
func itemData(i int, kind string, limit int) ([]byte, bool, error) {
	name := C.CString(kind)
	defer C.free(unsafe.Pointer(name))
	var size C.long
	data := C.pbData(C.int(i), name, C.long(limit), &size)
	if data == nil {
		if size > 0 {
			return nil, false, fmt.Errorf("more than %d MB", maxSnapshot>>20)
		}
		return nil, false, nil
	}
	defer C.free(data)
	return C.GoBytes(data, C.int(size)), true, nil
}

// keptTypes returns the types worth saving. Apps offer text and images in
// several types, which macOS can also make from one another, and dynamic
// types (dyn.…) only name the same data in another way.
func keptTypes(types []string) []string {
	var keep []string
	image := ""
	for _, preferred := range []string{"public.png", "public.tiff", "public.jpeg"} {
		if slices.Contains(types, preferred) {
			image = preferred
			break
		}
	}
	hasText := slices.Contains(types, "public.utf8-plain-text")
	for _, t := range types {
		switch {
		case t == "", strings.HasPrefix(t, "dyn."), slices.Contains(keep, t),
			hasText && (t == "public.utf16-plain-text" || t == "public.utf16-external-plain-text" || t == "NSStringPboardType"),
			image != "" && t != image && slices.Contains([]string{"public.png", "public.tiff", "public.jpeg", "NeXT TIFF v4.0 pasteboard type", "Apple PNG pasteboard type"}, t):
			continue
		}
		keep = append(keep, t)
	}
	return keep
}

// restore replaces the clipboard with saved items.
func (pasteboard) restore(items []pasteboardItem) error {
	buf := binary.NativeEndian.AppendUint32(nil, uint32(len(items)))
	for _, item := range items {
		buf = binary.NativeEndian.AppendUint32(buf, uint32(len(item)))
		for _, d := range item {
			buf = binary.NativeEndian.AppendUint32(buf, uint32(len(d.kind)))
			buf = append(buf, d.kind...)
			buf = binary.NativeEndian.AppendUint32(buf, uint32(len(d.data)))
			buf = append(buf, d.data...)
		}
	}
	c := C.CBytes(buf)
	defer C.free(c)
	if C.pbRestore((*C.uchar)(c), C.long(len(buf))) < 0 {
		return errors.New("restore clipboard: macOS refused")
	}
	return nil
}
