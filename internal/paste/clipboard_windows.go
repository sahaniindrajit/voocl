package paste

import (
	"context"
	"errors"
	"fmt"
	"runtime"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Standard clipboard formats used here.
const (
	cfBitmap       = 2
	cfMetafilePict = 3
	cfPalette      = 9
	cfUnicodeText  = 13
	cfEnhMetafile  = 14
	cfOwnerDisplay = 0x80
	cfPrivateFirst = 0x200
	cfGDIObjLast   = 0x3FF
)

const (
	gmemMoveable = 0x0002

	// openTimeout is how long to wait for another app to let go of the
	// clipboard. Only one can have it open at a time.
	openTimeout = time.Second
	openPoll    = 10 * time.Millisecond

	// maxSnapshot is the most clipboard data worth copying. Larger contents
	// are not restored.
	maxSnapshot = 128 << 20
)

var (
	user32                         = windows.NewLazySystemDLL("user32.dll")
	procOpenClipboard              = user32.NewProc("OpenClipboard")
	procCloseClipboard             = user32.NewProc("CloseClipboard")
	procEmptyClipboard             = user32.NewProc("EmptyClipboard")
	procEnumClipboardFormats       = user32.NewProc("EnumClipboardFormats")
	procGetClipboardData           = user32.NewProc("GetClipboardData")
	procSetClipboardData           = user32.NewProc("SetClipboardData")
	procGetClipboardFormatName     = user32.NewProc("GetClipboardFormatNameW")
	procRegisterClipboardFormat    = user32.NewProc("RegisterClipboardFormatW")
	procGetClipboardSequenceNumber = user32.NewProc("GetClipboardSequenceNumber")

	kernel32         = windows.NewLazySystemDLL("kernel32.dll")
	procGlobalAlloc  = kernel32.NewProc("GlobalAlloc")
	procGlobalFree   = kernel32.NewProc("GlobalFree")
	procGlobalLock   = kernel32.NewProc("GlobalLock")
	procGlobalUnlock = kernel32.NewProc("GlobalUnlock")
	procGlobalSize   = kernel32.NewProc("GlobalSize")
	procMoveMemory   = kernel32.NewProc("RtlMoveMemory")
)

var errTooLarge = errors.New("clipboard contents are too large to save")

// clipboardItem is the data of one clipboard format.
type clipboardItem struct {
	format uint32
	data   []byte
}

// privateFormats mark text that clipboard managers, history and cloud sync
// should ignore.
type privateFormats struct{ exclude, history, cloud uint32 }

func registerPrivateFormats() (privateFormats, error) {
	var f privateFormats
	for _, r := range []struct {
		name string
		id   *uint32
	}{
		{"ExcludeClipboardContentFromMonitorProcessing", &f.exclude},
		{"CanIncludeInClipboardHistory", &f.history},
		{"CanUploadToCloudClipboard", &f.cloud},
	} {
		name, err := windows.UTF16PtrFromString(r.name)
		if err != nil {
			return f, fmt.Errorf("register clipboard format: %w", err)
		}
		id, _, err := procRegisterClipboardFormat.Call(uintptr(unsafe.Pointer(name)))
		if id == 0 {
			return f, fmt.Errorf("register clipboard format: %w", err)
		}
		*r.id = uint32(id)
	}
	return f, nil
}

func (s *winSystem) sequence() uint32 {
	n, _, _ := procGetClipboardSequenceNumber.Call()
	return uint32(n)
}

// save copies every format that is plain memory. Windows recreates the others
// (such as CF_BITMAP from CF_DIB) on demand.
func (s *winSystem) save(ctx context.Context) (snapshot, error) {
	var items []clipboardItem
	err := withClipboard(ctx, func() error {
		total := 0
		for format := nextFormat(0); format != 0; format = nextFormat(format) {
			if !isPlainMemory(format) {
				continue
			}
			data, ok := readFormat(format, maxSnapshot-total)
			if !ok {
				return errTooLarge
			}
			if data == nil {
				continue
			}
			total += len(data)
			items = append(items, clipboardItem{format, data})
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return items, nil
}

func (s *winSystem) text(ctx context.Context) (string, error) {
	var text string
	err := withClipboard(ctx, func() error {
		data, ok := readFormat(cfUnicodeText, maxSnapshot)
		if !ok {
			return errTooLarge
		}
		if len(data) >= 2 {
			text = windows.UTF16ToString(unsafe.Slice((*uint16)(unsafe.Pointer(&data[0])), len(data)/2))
		}
		return nil
	})
	return text, err
}

func (s *winSystem) restore(ctx context.Context, snap snapshot) error {
	items, ok := snap.([]clipboardItem)
	if !ok {
		return errors.New("restore clipboard: unknown snapshot")
	}
	return setClipboard(ctx, items)
}

func (s *winSystem) setText(ctx context.Context, text string, temporary bool) error {
	// Windows ends lines with CR LF. Simple text fields show nothing else as a
	// line break.
	text = strings.ReplaceAll(strings.ReplaceAll(text, "\r\n", "\n"), "\n", "\r\n")
	utf16, err := windows.UTF16FromString(text)
	if err != nil {
		return fmt.Errorf("encode text: %w", err)
	}
	data := unsafe.Slice((*byte)(unsafe.Pointer(&utf16[0])), len(utf16)*2)
	items := []clipboardItem{{cfUnicodeText, data}}
	if temporary {
		no := make([]byte, 4) // a DWORD of 0
		items = append(items, clipboardItem{s.formats.exclude, no}, clipboardItem{s.formats.history, no}, clipboardItem{s.formats.cloud, no})
	}
	return setClipboard(ctx, items)
}

// setClipboard replaces the clipboard's contents with items.
func setClipboard(ctx context.Context, items []clipboardItem) error {
	return withClipboard(ctx, func() error {
		if ok, _, err := procEmptyClipboard.Call(); ok == 0 {
			return fmt.Errorf("empty clipboard: %w", err)
		}
		for _, it := range items {
			if err := writeFormat(it); err != nil {
				return err
			}
		}
		return nil
	})
}

// withClipboard runs f with the clipboard open (OpenClipboard), waiting if
// another app has it. Opening and closing must happen on the same thread.
//
// The clipboard is opened without an owner window. An owner would get messages
// from other apps and block them when it doesn't answer.
func withClipboard(ctx context.Context, f func() error) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	for waited := time.Duration(0); ; waited += openPoll {
		ok, _, err := procOpenClipboard.Call(0)
		if ok != 0 {
			break
		}
		if waited >= openTimeout {
			return fmt.Errorf("open clipboard: %w", err)
		}
		if err := sleep(ctx, openPoll); err != nil {
			return fmt.Errorf("open clipboard: %w", err)
		}
	}
	defer func() { _, _, _ = procCloseClipboard.Call() }() // fails only if the clipboard isn't open
	return f()
}

func nextFormat(format uint32) uint32 {
	next, _, _ := procEnumClipboardFormats.Call(uintptr(format)) // 0 is the end of the list
	return uint32(next)
}

// isPlainMemory reports whether a format's data is a block of global memory
// that means the same when put back later.
func isPlainMemory(format uint32) bool {
	switch format {
	case cfBitmap, cfMetafilePict, cfPalette, cfEnhMetafile:
		return false // handles to graphics objects
	}
	if format >= cfOwnerDisplay && format <= cfOwnerDisplay+0xF || format >= cfPrivateFirst && format <= cfGDIObjLast {
		return false // private to the app that set them
	}
	switch formatName(format) {
	case "DataObject", "Ole Private Data":
		return false // pointers into the app that set them
	}
	return true
}

func formatName(format uint32) string {
	var buf [128]uint16
	n, _, _ := procGetClipboardFormatName.Call(uintptr(format), uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf))) // 0 for standard formats
	return windows.UTF16ToString(buf[:n])
}

// readFormat copies one format's data (GetClipboardData). It returns nil data
// when the format has none, and ok = false when it's larger than limit.
func readFormat(format uint32, limit int) (data []byte, ok bool) {
	h, _, _ := procGetClipboardData.Call(uintptr(format))
	if h == 0 {
		return nil, true
	}
	size, _, _ := procGlobalSize.Call(h)
	if size == 0 {
		return nil, true
	}
	if size > uintptr(limit) {
		return nil, false
	}
	src, _, _ := procGlobalLock.Call(h)
	if src == 0 {
		return nil, true
	}
	defer func() { _, _, _ = procGlobalUnlock.Call(h) }() // reports whether the memory is still locked, not an error
	data = make([]byte, size)
	_, _, _ = procMoveMemory.Call(uintptr(unsafe.Pointer(&data[0])), src, size) // returns nothing
	return data, true
}

// writeFormat hands a copy of the data to the clipboard (SetClipboardData),
// which then owns the memory.
func writeFormat(it clipboardItem) error {
	if len(it.data) == 0 {
		return nil
	}
	size := uintptr(len(it.data))
	h, _, err := procGlobalAlloc.Call(gmemMoveable, size)
	if h == 0 {
		return fmt.Errorf("allocate clipboard memory: %w", err)
	}
	dst, _, err := procGlobalLock.Call(h)
	if dst == 0 {
		_, _, _ = procGlobalFree.Call(h) // nothing more to do if freeing fails
		return fmt.Errorf("lock clipboard memory: %w", err)
	}
	_, _, _ = procMoveMemory.Call(dst, uintptr(unsafe.Pointer(&it.data[0])), size) // returns nothing
	_, _, _ = procGlobalUnlock.Call(h)                                             // reports whether the memory is still locked
	if r, _, err := procSetClipboardData.Call(uintptr(it.format), h); r == 0 {
		_, _, _ = procGlobalFree.Call(h) // nothing more to do if freeing fails
		return fmt.Errorf("set clipboard data: %w", err)
	}
	return nil
}
