package audio

import (
	"encoding/binary"
	"unicode/utf16"
)

// defaultSource tells which microphones the system prefers when the user
// chose "System default".
type defaultSource interface {
	// preferred returns the system's IDs of the preferred microphones, most
	// preferred first. None means the sound library's default is right.
	preferred() ([]string, error)
}

// endpoint is a microphone as the sound library lists it.
type endpoint struct {
	key   string // the system's own ID, such as a WASAPI endpoint ID
	name  string
	index int // in the sound library's list
}

// chooseDefault returns the listed microphone the system prefers most. The
// list is only read when the system prefers any, because reading it takes
// time. ok is false if the sound library's own default should be used.
func chooseDefault(src defaultSource, list func() ([]endpoint, error)) (e endpoint, ok bool, err error) {
	ids, err := src.preferred()
	if err != nil || len(ids) == 0 {
		return endpoint{}, false, err
	}
	endpoints, err := list()
	if err != nil {
		return endpoint{}, false, err
	}
	for _, id := range ids {
		for _, e := range endpoints {
			if e.key == id {
				return e, true, nil
			}
		}
	}
	return endpoint{}, false, nil
}

// wideString reads a NUL-terminated UTF-16LE string, the way WASAPI device
// IDs are kept in miniaudio's device ID.
func wideString(b []byte) string {
	units := make([]uint16, 0, len(b)/2)
	for i := 0; i+1 < len(b); i += 2 {
		u := binary.LittleEndian.Uint16(b[i:])
		if u == 0 {
			break
		}
		units = append(units, u)
	}
	return string(utf16.Decode(units))
}
