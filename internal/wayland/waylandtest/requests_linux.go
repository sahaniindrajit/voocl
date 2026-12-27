package waylandtest

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"syscall"
)

// The desktop's globals, by name.
var globalNames = map[uint32]string{1: "wl_seat", 2: "manager", 3: "windows"}

// request handles a request of a client.
func (c *client) request(object uint32, opcode uint16, a *args) {
	c.d.mu.Lock()
	kind := c.kinds[object]
	c.d.mu.Unlock()
	if kind == "" { // real desktops end the connection for this
		c.send(1, 0, nil, uint32(1), uint32(0), fmt.Sprintf("invalid object %d", object)) // error
		_ = c.sock.Close()                                                                // ends the reader
		return
	}
	switch kind + "." + string(rune('0'+opcode)) {
	case "wl_display.0": // sync
		callback := a.uint()
		c.send(callback, 0, nil, uint32(0)) // done
		c.send(1, 1, nil, callback)         // delete_id
	case "wl_display.1": // get_registry
		registry := a.uint()
		c.remember(registry, "registry")
		c.send(registry, 0, nil, uint32(1), "wl_seat", uint32(7)) // global
		if c.d.Manager != "none" {
			c.send(registry, 0, nil, uint32(2), c.d.Manager, c.d.ManagerVersion)
		}
		if c.d.Windows != nil {
			c.send(registry, 0, nil, uint32(3), "org_kde_plasma_window_management", c.d.WindowVersion)
		}
	case "registry.0": // bind
		name, _, _, id := a.uint(), a.string(), a.uint(), a.uint()
		c.remember(id, globalNames[name])
		if globalNames[name] == "windows" {
			for i := range c.d.Windows {
				c.send(id, 4, nil, uint32(i), windowID(i)) // window_with_uuid
			}
		}
	case "windows.2": // get_window_by_uuid
		id, uuid := a.uint(), a.string()
		c.remember(id, "window")
		i, err := strconv.Atoi(strings.TrimSuffix(strings.TrimPrefix(uuid, "{window-"), "}"))
		if err != nil || i >= len(c.d.Windows) {
			c.send(id, 5, nil) // unmapped
			return
		}
		w := c.d.Windows[i]
		c.send(id, 0, nil, w.Title) // title_changed
		c.send(id, 1, nil, w.App)   // app_id_changed
		c.send(id, 2, nil, w.State) // state_changed
		c.send(id, 6, nil)          // initial_state
	case "windows.3": // get_stacking_order
		id := a.uint()
		for i := range c.d.Windows {
			c.send(id, 0, nil, windowID(i)) // window
		}
		c.send(id, 1, nil) // done
	case "manager.0": // create_data_source
		c.remember(a.uint(), "source")
	case "manager.1": // get_data_device
		device := a.uint()
		c.remember(device, "device")
		c.d.mu.Lock()
		c.devices = append(c.devices, device)
		sel := c.d.sel
		c.d.mu.Unlock()
		c.announce(device, 0, sel[0])
		c.announce(device, 1, sel[1])
	case "source.0": // offer
		source, format := object, a.string()
		c.d.mu.Lock()
		c.formats[source] = append(c.formats[source], format)
		c.d.mu.Unlock()
	case "source.1", "offer.1", "manager.2": // destroy
		c.d.mu.Lock()
		delete(c.kinds, object)
		delete(c.offers, object)
		c.d.mu.Unlock()
		if object < 0xff000000 {
			c.send(1, 1, nil, object) // delete_id
		}
	case "device.0", "device.2": // set_selection, set_primary_selection
		c.setSelection(int(opcode/2), a.uint())
	case "device.1": // destroy
		c.d.mu.Lock()
		delete(c.kinds, object)
		c.devices = without(c.devices, object)
		c.d.mu.Unlock()
		c.send(1, 1, nil, object)
	case "offer.0": // receive
		format, f := a.string(), c.takeFile()
		c.d.mu.Lock()
		o := c.offers[object]
		c.d.mu.Unlock()
		switch {
		case f != nil && o != nil:
			c.d.fetch(o, format, f)
		case f != nil:
			_ = f.Close()
		}
	}
}

func windowID(i int) string { return "{window-" + strconv.Itoa(i) + "}" }

func (c *client) setSelection(sel int, source uint32) {
	if source == 0 {
		c.d.set(sel, nil)
		return
	}
	c.d.mu.Lock()
	formats := c.formats[source]
	c.d.mu.Unlock()
	c.d.set(sel, &offered{owner: c, source: source, formats: formats})
}

func (c *client) remember(id uint32, kind string) {
	c.d.mu.Lock()
	defer c.d.mu.Unlock()
	c.kinds[id] = kind
}

func (c *client) takeFile() *os.File {
	if len(c.fds) == 0 {
		return nil
	}
	f := c.fds[0]
	c.fds = c.fds[1:]
	return f
}

// send sends an event. Arguments are uint32 or string.
func (c *client) send(object uint32, opcode uint16, f *os.File, values ...any) {
	msg := make([]byte, 8, 64)
	for _, v := range values {
		switch v := v.(type) {
		case uint32:
			msg = order.AppendUint32(msg, v)
		case string:
			msg = order.AppendUint32(msg, uint32(len(v)+1))
			msg = append(append(msg, v...), 0)
			for len(msg)%4 != 0 {
				msg = append(msg, 0)
			}
		}
	}
	order.PutUint32(msg, object)
	order.PutUint32(msg[4:], uint32(len(msg))<<16|uint32(opcode))
	var oob []byte
	if f != nil {
		oob = syscall.UnixRights(int(f.Fd()))
	}
	c.write.Lock()
	defer c.write.Unlock()
	_, _, _ = c.sock.WriteMsgUnix(msg, oob, nil) // a client that's gone gets nothing
}

func without(ids []uint32, id uint32) []uint32 {
	var rest []uint32
	for _, i := range ids {
		if i != id {
			rest = append(rest, i)
		}
	}
	return rest
}

// args reads a request's arguments.
type args struct{ data []byte }

func (a *args) uint() uint32 {
	if len(a.data) < 4 {
		return 0
	}
	v := order.Uint32(a.data)
	a.data = a.data[4:]
	return v
}

func (a *args) string() string {
	n := int(a.uint())
	padded := (n + 3) &^ 3
	if n == 0 || len(a.data) < padded {
		return ""
	}
	s := string(a.data[:n-1])
	a.data = a.data[padded:]
	return s
}
