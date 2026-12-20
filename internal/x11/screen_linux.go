package x11

import (
	"image"
	"strconv"
	"strings"

	"github.com/jezek/xgb/randr"
	"github.com/jezek/xgb/xproto"
)

// Scale returns how much larger than normal the user wants things, 1 for 100%.
func (c *Conn) Scale() float32 {
	return parseScale(string(c.Property(c.Root, "RESOURCE_MANAGER")))
}

// parseScale reads the font resolution that desktops set, where 96 is normal.
func parseScale(resources string) float32 {
	const normal = 96
	for line := range strings.SplitSeq(resources, "\n") {
		name, value, _ := strings.Cut(line, ":")
		if name != "Xft.dpi" {
			continue
		}
		if dpi, err := strconv.ParseFloat(strings.TrimSpace(value), 32); err == nil {
			return min(max(float32(dpi)/normal, 1), 4)
		}
	}
	return 1
}

// WorkArea returns the part of the screen that apps can use, on the monitor
// with the active window.
func (c *Conn) WorkArea() image.Rectangle {
	whole := image.Rect(0, 0, int(c.Screen.WidthInPixels), int(c.Screen.HeightInPixels))
	if size, err := xproto.GetGeometry(c.Conn, xproto.Drawable(c.Root)).Reply(); err == nil {
		whole = image.Rect(0, 0, int(size.Width), int(size.Height)) // it may have changed
	}
	var desktop image.Rectangle
	if area := c.numbers(c.Root, "_NET_WORKAREA"); len(area) >= 4 {
		desktop = image.Rect(int(area[0]), int(area[1]), int(area[0]+area[2]), int(area[1]+area[3]))
	}
	return workArea(c.monitors(), whole, desktop, c.activeCenter())
}

// workArea picks the monitor that at is on, or the first one. Panels are only
// known for the whole desktop, so only those at its edges count.
func workArea(monitors []image.Rectangle, whole, desktop image.Rectangle, at image.Point) image.Rectangle {
	area := whole
	for i, m := range monitors {
		if i == 0 || at.In(m) {
			area = m
		}
	}
	if free := area.Intersect(desktop); !free.Empty() {
		return free
	}
	return area
}

// monitors returns the monitors, the main one first.
func (c *Conn) monitors() []image.Rectangle {
	if !c.has("RANDR") {
		return nil
	}
	// The server refuses newer requests from clients that don't ask first.
	if _, err := randr.QueryVersion(c.Conn, 1, 5).Reply(); err != nil {
		return nil
	}
	reply, err := randr.GetMonitors(c.Conn, c.Root, true).Reply()
	if err != nil {
		return nil
	}
	var list []image.Rectangle
	for _, m := range reply.Monitors {
		r := image.Rect(int(m.X), int(m.Y), int(m.X)+int(m.Width), int(m.Y)+int(m.Height))
		if m.Primary {
			list = append([]image.Rectangle{r}, list...)
		} else {
			list = append(list, r)
		}
	}
	return list
}

func (c *Conn) has(extension string) bool {
	c.ExtLock.RLock()
	defer c.ExtLock.RUnlock()
	_, ok := c.Extensions[extension]
	return ok
}

// activeCenter returns the center of the active window. Without one it's
// outside of every monitor.
func (c *Conn) activeCenter() image.Point {
	nowhere := image.Pt(-1<<20, -1<<20)
	w, ok := c.ActiveWindow()
	if !ok {
		return nowhere
	}
	size, err := xproto.GetGeometry(c.Conn, xproto.Drawable(w)).Reply()
	if err != nil {
		return nowhere
	}
	center, err := xproto.TranslateCoordinates(c.Conn, w, c.Root, int16(size.Width/2), int16(size.Height/2)).Reply()
	if err != nil {
		return nowhere
	}
	return image.Pt(int(center.DstX), int(center.DstY))
}
