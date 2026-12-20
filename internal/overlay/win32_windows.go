package overlay

import (
	"fmt"
	"image"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Window styles, messages and flags from winuser.h.
const (
	wsPopup         = 0x80000000
	wsExTopmost     = 0x00000008
	wsExTransparent = 0x00000020
	wsExToolWindow  = 0x00000080
	wsExLayered     = 0x00080000
	wsExNoActivate  = 0x08000000

	wmSettingChange = 0x001A
	wmMouseActivate = 0x0021
	wmDisplayChange = 0x007E
	wmTimer         = 0x0113
	wmLButtonDown   = 0x0201
	wmLButtonUp     = 0x0202
	wmDpiChanged    = 0x02E0
	wmWake          = 0x8001 // WM_APP + 1: look at the wanted view
	wmStop          = 0x8002 // WM_APP + 2: end Run

	maNoActivate            = 3
	swHide                  = 0
	swpNoSize               = 0x0001
	swpNoMove               = 0x0002
	swpNoActivate           = 0x0010
	swpShowWindow           = 0x0040
	monitorDefaultToPrimary = 1
	ulwAlpha                = 2
	defaultDPI              = 96
)

// Negative constants are variables, because converting a negative constant to
// uintptr doesn't compile.
var (
	gwlExStyle      = -20
	hwndTopmost     = -1
	dpiPerMonitorV2 = ^uintptr(3) // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2, -4
)

var (
	user32                           = windows.NewLazySystemDLL("user32.dll")
	procRegisterClassEx              = user32.NewProc("RegisterClassExW")
	procUnregisterClass              = user32.NewProc("UnregisterClassW")
	procCreateWindowEx               = user32.NewProc("CreateWindowExW")
	procDestroyWindow                = user32.NewProc("DestroyWindow")
	procDefWindowProc                = user32.NewProc("DefWindowProcW")
	procGetMessage                   = user32.NewProc("GetMessageW")
	procDispatchMessage              = user32.NewProc("DispatchMessageW")
	procPostMessage                  = user32.NewProc("PostMessageW")
	procPostQuitMessage              = user32.NewProc("PostQuitMessage")
	procShowWindow                   = user32.NewProc("ShowWindow")
	procSetWindowPos                 = user32.NewProc("SetWindowPos")
	procSetWindowLongPtr             = user32.NewProc("SetWindowLongPtrW")
	procSetTimer                     = user32.NewProc("SetTimer")
	procKillTimer                    = user32.NewProc("KillTimer")
	procGetCursorPos                 = user32.NewProc("GetCursorPos")
	procMonitorFromWindow            = user32.NewProc("MonitorFromWindow")
	procGetMonitorInfo               = user32.NewProc("GetMonitorInfoW")
	procUpdateLayeredWindow          = user32.NewProc("UpdateLayeredWindow")
	procSetThreadDpiAwarenessContext = user32.NewProc("SetThreadDpiAwarenessContext")

	procGetDpiForMonitor = windows.NewLazySystemDLL("shcore.dll").NewProc("GetDpiForMonitor")

	gdi32                  = windows.NewLazySystemDLL("gdi32.dll")
	procCreateCompatibleDC = gdi32.NewProc("CreateCompatibleDC")
	procDeleteDC           = gdi32.NewProc("DeleteDC")
	procCreateDIBSection   = gdi32.NewProc("CreateDIBSection")
	procSelectObject       = gdi32.NewProc("SelectObject")
	procDeleteObject       = gdi32.NewProc("DeleteObject")
)

type point struct{ x, y int32 }

type winRect struct{ left, top, right, bottom int32 }

// message mirrors MSG.
type message struct {
	hwnd           windows.HWND
	message        uint32
	wParam, lParam uintptr
	time           uint32
	pt             point
}

// windowClassEx mirrors WNDCLASSEXW.
type windowClassEx struct {
	size, style                        uint32
	wndProc                            uintptr
	classExtra, windowExtra            int32
	instance, icon, cursor, background windows.Handle
	menuName, className                *uint16
	iconSmall                          windows.Handle
}

// monitorInfo mirrors MONITORINFO.
type monitorInfo struct {
	size          uint32
	monitor, work winRect
	flags         uint32
}

// bitmapInfoHeader mirrors BITMAPINFOHEADER.
type bitmapInfoHeader struct {
	size                         uint32
	width, height                int32
	planes, bitCount             uint16
	compression, imageSize       uint32
	xPelsPerMeter, yPelsPerMeter int32
	colorsUsed, colorsImportant  uint32
}

// blendFunction mirrors BLENDFUNCTION.
type blendFunction struct{ op, flags, alpha, format byte }

// monitorScale returns how many physical pixels one logical pixel has.
func monitorScale(monitor uintptr) float32 {
	var x, y uint32
	if procGetDpiForMonitor.Find() != nil {
		return 1
	}
	if hr, _, _ := procGetDpiForMonitor.Call(monitor, 0, uintptr(unsafe.Pointer(&x)), uintptr(unsafe.Pointer(&y))); hr != 0 || x == 0 {
		return 1
	}
	return float32(x) / defaultDPI
}

// bitmap is memory that Windows can draw from (a DIB section).
type bitmap struct {
	dc, handle uintptr
	width      int
	height     int
	pixels     []byte // BGRA, premultiplied
}

func newBitmap(width, height int) (*bitmap, error) {
	dc, _, err := procCreateCompatibleDC.Call(0)
	if dc == 0 {
		return nil, fmt.Errorf("create device context: %w", err)
	}
	h := bitmapInfoHeader{width: int32(width), height: -int32(height), planes: 1, bitCount: 32} // negative height: top row first
	h.size = uint32(unsafe.Sizeof(h))
	var bits unsafe.Pointer
	handle, _, err := procCreateDIBSection.Call(dc, uintptr(unsafe.Pointer(&h)), 0, uintptr(unsafe.Pointer(&bits)), 0, 0)
	if handle == 0 || bits == nil {
		_, _, _ = procDeleteDC.Call(dc) // nothing more to do if this fails
		return nil, fmt.Errorf("create bitmap: %w", err)
	}
	_, _, _ = procSelectObject.Call(dc, handle) // returns the previous bitmap
	return &bitmap{dc: dc, handle: handle, width: width, height: height, pixels: unsafe.Slice((*byte)(bits), width*height*4)}, nil
}

func (b *bitmap) free() {
	if b == nil {
		return
	}
	_, _, _ = procDeleteDC.Call(b.dc)         // nothing more to do if this fails
	_, _, _ = procDeleteObject.Call(b.handle) // as above
}

// show copies img into the bitmap and displays it at pos.
func (b *bitmap) show(hwnd windows.HWND, pos point, img *image.RGBA) error {
	for i := 0; i+3 < len(img.Pix) && i+3 < len(b.pixels); i += 4 {
		b.pixels[i], b.pixels[i+1], b.pixels[i+2], b.pixels[i+3] = img.Pix[i+2], img.Pix[i+1], img.Pix[i], img.Pix[i+3]
	}
	size := point{int32(b.width), int32(b.height)}
	var source point
	blend := blendFunction{alpha: 255, format: 1} // AC_SRC_OVER with AC_SRC_ALPHA
	r, _, err := procUpdateLayeredWindow.Call(uintptr(hwnd), 0,
		uintptr(unsafe.Pointer(&pos)), uintptr(unsafe.Pointer(&size)), b.dc, uintptr(unsafe.Pointer(&source)),
		0, uintptr(unsafe.Pointer(&blend)), ulwAlpha)
	if r == 0 {
		return fmt.Errorf("update layered window: %w", err)
	}
	return nil
}
