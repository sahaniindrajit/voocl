package wayland

import (
	"fmt"
	"os"
	"syscall"
)

// send sends a request. Arguments are uint32, int32, string or *os.File.
func (c *Conn) send(object uint32, opcode uint16, args ...any) error {
	msg := make([]byte, 8, 64)
	var fds []int
	for _, a := range args {
		switch v := a.(type) {
		case uint32:
			msg = order.AppendUint32(msg, v)
		case int32:
			msg = order.AppendUint32(msg, uint32(v))
		case string:
			msg = appendString(msg, v)
		case *os.File:
			fds = append(fds, int(v.Fd()))
		default:
			return fmt.Errorf("send a Wayland request: can't send %T", a)
		}
	}
	order.PutUint32(msg, object)
	order.PutUint32(msg[4:], uint32(len(msg))<<16|uint32(opcode))
	var oob []byte
	if len(fds) > 0 {
		oob = syscall.UnixRights(fds...)
	}
	c.write.Lock()
	defer c.write.Unlock()
	if _, _, err := c.sock.WriteMsgUnix(msg, oob, nil); err != nil {
		select {
		case <-c.done:
			return c.cause()
		default:
		}
		return fmt.Errorf("send a Wayland request: %w", err)
	}
	return nil
}

func appendString(msg []byte, s string) []byte {
	msg = order.AppendUint32(msg, uint32(len(s)+1))
	msg = append(msg, s...)
	msg = append(msg, 0)
	for len(msg)%4 != 0 {
		msg = append(msg, 0)
	}
	return msg
}

// event is the body of an event, read from the start.
type event struct {
	data []byte
	conn *Conn
	bad  bool // the body was shorter than its arguments
}

func (e *event) uint() uint32 {
	if len(e.data) < 4 {
		e.bad = true
		return 0
	}
	v := order.Uint32(e.data)
	e.data = e.data[4:]
	return v
}

func (e *event) string() string {
	n := int(e.uint())
	padded := (n + 3) &^ 3
	if n == 0 || len(e.data) < padded {
		e.bad = e.bad || n != 0
		return ""
	}
	s := string(e.data[:n-1]) // without the closing zero
	e.data = e.data[padded:]
	return s
}

// file returns the file that came with the event. The caller closes it.
func (e *event) file() *os.File { return e.conn.takeFile() }
