package overlay

import (
	"context"
	"errors"
	"fmt"
	"image"
	"time"

	"github.com/jezek/xgb"
	"github.com/jezek/xgb/shape"
	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/x11"
)

const (
	// frameTime is the time between pictures while something moves.
	frameTime = 16 * time.Millisecond
	// bottomGap is the space between the canvas and the edge of the screen or
	// the panel there, in logical pixels.
	bottomGap = 2
	// windowName is how tests and window managers find the bar.
	windowName = "Voocl floating bar"
)

// window is the running bar. Only the goroutine of Run uses it.
type window struct {
	bar    *Bar
	conn   *x11.Conn
	id     xproto.Window
	gc     xproto.Gcontext
	depth  byte
	clear  bool // the desktop shows transparent windows
	scene  *scene
	canvas *canvas
	pixmap xproto.Pixmap // the next picture
	pixels []byte

	shown   bool
	pointer [2]float32 // on the canvas, in logical pixels; negative if it's elsewhere
	pressed Action
	areas   []xproto.Rectangle // where clicks go to the bar
}

// Run shows the bar until ctx is done.
func (b *Bar) Run(ctx context.Context) error {
	conn, err := x11.Connect(ctx)
	if err != nil {
		return fmt.Errorf("create floating bar: %w", err)
	}
	events := conn.Events()
	defer func() {
		conn.Close()       // the window goes with it
		for range events { // what arrived in the meantime
		}
	}()
	w := &window{bar: b, conn: conn, scene: newScene(b.opts.Level, false), pointer: [2]float32{-1, -1}}
	if err := w.create(); err != nil {
		return fmt.Errorf("create floating bar: %w", err)
	}
	wake := make(chan struct{}, 1)
	b.setWake(func() {
		select {
		case wake <- struct{}{}:
		default: // it's awake already
		}
	})
	defer b.setWake(nil)
	w.takeRequest()

	ticker := time.NewTicker(frameTime)
	defer ticker.Stop()
	for {
		var frames <-chan time.Time // nil while nothing moves
		if w.shown && w.scene.animating() {
			frames = ticker.C
		}
		select {
		case now := <-frames:
			w.frame(now)
		case <-wake:
			w.takeRequest()
		case e, ok := <-events:
			if !ok {
				return errors.New("floating bar lost the connection to the X server")
			}
			w.handle(e)
		case <-ctx.Done():
			return nil
		}
	}
}

func (b *Bar) setWake(f func()) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.wake = f
}

// create makes a window that the window manager leaves alone, so it never gets
// the focus.
func (w *window) create() error {
	x, screen := w.conn.Conn, w.conn.Screen
	var err error
	if w.id, err = xproto.NewWindowId(x); err != nil {
		return err
	}
	if w.gc, err = xproto.NewGcontextId(x); err != nil {
		return err
	}
	visual, colors := screen.RootVisual, screen.DefaultColormap
	w.depth = screen.RootDepth
	if v := w.transparentVisual(); v != 0 {
		w.clear, w.depth, visual = true, 32, v
		if colors, err = xproto.NewColormapId(x); err != nil {
			return err
		}
		if err := xproto.CreateColormapChecked(x, xproto.ColormapAllocNone, colors, w.conn.Root, visual).Check(); err != nil {
			return err
		}
	}
	const events = xproto.EventMaskButtonPress | xproto.EventMaskButtonRelease | xproto.EventMaskPointerMotion | xproto.EventMaskLeaveWindow
	err = xproto.CreateWindowChecked(x, w.depth, w.id, w.conn.Root, 0, 0, 1, 1, 0, xproto.WindowClassInputOutput, visual,
		xproto.CwBackPixel|xproto.CwBorderPixel|xproto.CwOverrideRedirect|xproto.CwEventMask|xproto.CwColormap,
		[]uint32{0, 0, 1, events, uint32(colors)}).Check()
	if err != nil {
		return err
	}
	if err := xproto.CreateGCChecked(x, w.gc, xproto.Drawable(w.id), 0, nil).Check(); err != nil {
		return err
	}
	if err := w.describe(); err != nil {
		return err
	}
	return w.setAreas(nil)
}

// transparentVisual returns a visual with an alpha channel, or 0 if the
// desktop doesn't blend windows.
func (w *window) transparentVisual() xproto.Visualid {
	compositor, err := w.conn.Atom(fmt.Sprintf("_NET_WM_CM_S%d", w.conn.DefaultScreen))
	if err != nil {
		return 0
	}
	if owner, err := xproto.GetSelectionOwner(w.conn.Conn, compositor).Reply(); err != nil || owner.Owner == 0 {
		return 0
	}
	for _, depth := range w.conn.Screen.AllowedDepths {
		for _, v := range depth.Visuals {
			if depth.Depth == 32 && v.Class == xproto.VisualClassTrueColor {
				return v.VisualId
			}
		}
	}
	return 0
}

// describe tells the desktop what the window is, so it gets no shadow or
// animation.
func (w *window) describe() error {
	kind, err := w.conn.Atom("_NET_WM_WINDOW_TYPE")
	if err != nil {
		return err
	}
	notification, err := w.conn.Atom("_NET_WM_WINDOW_TYPE_NOTIFICATION")
	if err != nil {
		return err
	}
	value := make([]byte, 4)
	xgb.Put32(value, uint32(notification))
	x := w.conn.Conn
	return errors.Join(
		xproto.ChangePropertyChecked(x, xproto.PropModeReplace, w.id, kind, xproto.AtomAtom, 32, 1, value).Check(),
		xproto.ChangePropertyChecked(x, xproto.PropModeReplace, w.id, xproto.AtomWmName, xproto.AtomString, 8, uint32(len(windowName)), []byte(windowName)).Check(),
	)
}

func (w *window) handle(e xgb.Event) {
	switch e := e.(type) {
	case xproto.MotionNotifyEvent:
		w.moveTo(e.EventX, e.EventY)
	case xproto.LeaveNotifyEvent:
		if e.Mode == xproto.NotifyModeNormal { // a click isn't leaving
			w.pointer, w.pressed = [2]float32{-1, -1}, ""
		}
	case xproto.ButtonPressEvent:
		w.moveTo(e.EventX, e.EventY)
		if e.Detail == xproto.ButtonIndex1 {
			w.pressed = w.scene.hover
		}
	case xproto.ButtonReleaseEvent:
		w.moveTo(e.EventX, e.EventY)
		if e.Detail == xproto.ButtonIndex1 && w.pressed != "" && w.pressed == w.scene.hover {
			w.bar.opts.OnAction(w.pressed)
		}
		w.pressed = ""
	}
}

func (w *window) moveTo(x, y int16) {
	if w.canvas == nil {
		return
	}
	w.pointer = [2]float32{float32(x) / w.canvas.scale, float32(y) / w.canvas.scale}
	w.scene.hover, _ = w.scene.buttonAt(w.pointer[0], w.pointer[1])
}

// takeRequest applies what Show and SetAlwaysShow asked for.
func (w *window) takeRequest() {
	b := w.bar
	b.mu.Lock()
	view := b.requested
	b.requested = nil
	w.scene.alwaysShow = b.alwaysShow
	b.mu.Unlock()

	now := time.Now()
	if view != nil {
		w.scene.show(*view, now)
	}
	w.frame(now)
}

// frame draws the picture for now, or hides the window if there is none.
func (w *window) frame(now time.Time) {
	if err := w.tryFrame(now); err != nil {
		w.bar.log.Warn("draw floating bar", "err", err)
	}
}

func (w *window) tryFrame(now time.Time) error {
	if !w.scene.visible() {
		return w.hide()
	}
	if !w.shown {
		if err := w.place(); err != nil {
			return err
		}
	}
	w.scene.hover, _ = w.scene.buttonAt(w.pointer[0], w.pointer[1])
	w.scene.draw(w.canvas, now)
	if !w.scene.visible() { // the fade-out just finished
		return w.hide()
	}
	if err := w.present(); err != nil {
		return err
	}
	if w.shown {
		return nil
	}
	w.shown = true
	above := []uint32{xproto.StackModeAbove}
	return errors.Join(
		xproto.ConfigureWindowChecked(w.conn.Conn, w.id, xproto.ConfigWindowStackMode, above).Check(),
		xproto.MapWindowChecked(w.conn.Conn, w.id).Check(),
		w.copyPicture(), // what was drawn before it was visible is lost
	)
}

func (w *window) hide() error {
	if !w.shown {
		return nil
	}
	w.shown = false
	w.pointer = [2]float32{-1, -1}
	return xproto.UnmapWindowChecked(w.conn.Conn, w.id).Check()
}

// place puts the bar at the bottom center of the monitor with the active
// window, and prepares a canvas for the user's scale.
func (w *window) place() error {
	x := w.conn.Conn
	scale := w.conn.Scale()
	if w.canvas == nil || w.canvas.scale != scale {
		c, err := newCanvas(scale)
		if err != nil {
			return err
		}
		size := c.img.Bounds().Size()
		pixmap, err := xproto.NewPixmapId(x)
		if err != nil {
			return err
		}
		if err := xproto.CreatePixmapChecked(x, w.depth, pixmap, xproto.Drawable(w.id), uint16(size.X), uint16(size.Y)).Check(); err != nil {
			return err
		}
		if w.pixmap != 0 {
			xproto.FreePixmap(x, w.pixmap)
		}
		w.canvas, w.pixmap, w.pixels = c, pixmap, make([]byte, len(c.img.Pix))
	}
	area, size := w.conn.WorkArea(), w.canvas.img.Bounds().Size()
	left := (area.Min.X + area.Max.X - size.X) / 2
	top := area.Max.Y - size.Y - int(bottomGap*scale)
	return xproto.ConfigureWindowChecked(x, w.id,
		xproto.ConfigWindowX|xproto.ConfigWindowY|xproto.ConfigWindowWidth|xproto.ConfigWindowHeight,
		[]uint32{uint32(int32(left)), uint32(int32(top)), uint32(size.X), uint32(size.Y)}).Check()
}

// present sends the picture to the server and makes the buttons clickable.
func (w *window) present() error {
	img := w.canvas.img
	for i := 0; i+3 < len(img.Pix); i += 4 {
		w.pixels[i], w.pixels[i+1], w.pixels[i+2], w.pixels[i+3] = img.Pix[i+2], img.Pix[i+1], img.Pix[i], img.Pix[i+3]
	}
	if !w.clear {
		if err := w.cutOut(img); err != nil {
			return err
		}
	}
	// Large pictures don't fit into one message.
	const most = 200_000
	size := img.Bounds().Size()
	rows := most / img.Stride
	for y := 0; y < size.Y; y += rows {
		n := min(rows, size.Y-y)
		err := xproto.PutImageChecked(w.conn.Conn, xproto.ImageFormatZPixmap, xproto.Drawable(w.pixmap), w.gc,
			uint16(size.X), uint16(n), 0, int16(y), 0, w.depth, w.pixels[y*img.Stride:(y+n)*img.Stride]).Check()
		if err != nil {
			return err
		}
	}
	var areas []xproto.Rectangle
	for _, b := range w.scene.buttons {
		scaled := func(v float32) int { return int(v * w.canvas.scale) }
		areas = append(areas, xproto.Rectangle{
			X: int16(scaled(b.area.x)), Y: int16(scaled(b.area.y)), Width: uint16(scaled(b.area.w)), Height: uint16(scaled(b.area.h)),
		})
	}
	return errors.Join(w.setAreas(areas), w.copyPicture())
}

// copyPicture shows the whole picture at once.
func (w *window) copyPicture() error {
	size := w.canvas.img.Bounds().Size()
	return xproto.CopyAreaChecked(w.conn.Conn, xproto.Drawable(w.pixmap), xproto.Drawable(w.id), w.gc, 0, 0, 0, 0, uint16(size.X), uint16(size.Y)).Check()
}

// setAreas lets clicks go to the app below everywhere but in areas.
func (w *window) setAreas(areas []xproto.Rectangle) error {
	if w.areas != nil && len(areas) == len(w.areas) {
		same := true
		for i := range areas {
			same = same && areas[i] == w.areas[i]
		}
		if same {
			return nil
		}
	}
	w.areas = append([]xproto.Rectangle{}, areas...)
	return shape.RectanglesChecked(w.conn.Conn, shape.SoSet, shape.SkInput, xproto.ClipOrderingUnsorted, w.id, 0, 0, areas).Check()
}

// cutOut gives the window the shape of the pill, where the desktop can't show
// transparent windows. The shadow is left out.
func (w *window) cutOut(img *image.RGBA) error {
	const opaque = 128
	size := img.Bounds().Size()
	var rows []xproto.Rectangle
	for y := range size.Y {
		first, last := -1, -1
		for x := range size.X {
			if img.Pix[y*img.Stride+x*4+3] >= opaque {
				if first < 0 {
					first = x
				}
				last = x
			}
		}
		if first >= 0 {
			rows = append(rows, xproto.Rectangle{X: int16(first), Y: int16(y), Width: uint16(last - first + 1), Height: 1})
		}
	}
	return shape.RectanglesChecked(w.conn.Conn, shape.SoSet, shape.SkBounding, xproto.ClipOrderingUnsorted, w.id, 0, 0, rows).Check()
}
