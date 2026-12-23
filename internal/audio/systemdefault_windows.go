package audio

import "github.com/sahaniindrajit/voocl/internal/win32"

// systemDefaults asks Windows for its default microphones. The one for
// communications comes first: Windows makes a headset that's plugged in the
// default for communications, while miniaudio only follows the other one.
type systemDefaults struct{}

func (systemDefaults) preferred() ([]string, error) { return win32.DefaultMicrophones() }
