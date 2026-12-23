package mute

import (
	"errors"
	"fmt"
	"unsafe"

	"golang.org/x/sys/windows"

	"github.com/sahaniindrajit/voocl/internal/win32"
)

// idEndpointVolume is IAudioEndpointVolume, and these are the positions of
// its used methods.
var idEndpointVolume = windows.GUID{Data1: 0x5CDF2C82, Data2: 0x841E, Data3: 0x4546, Data4: [8]byte{0x97, 0x22, 0x0C, 0xF7, 0x40, 0x78, 0x22, 0x9A}}

const (
	volumeSetMute = 14
	volumeGetMute = 15
)

// muteSpeakers mutes the default speakers (IAudioEndpointVolume). It keeps
// their ID, so restore finds them even if others are the default by then.
func muteSpeakers() (restore func() error, err error) {
	var id string
	err = win32.WithDeviceEnumerator(func(enumerator *win32.Object) error {
		device, err := win32.DefaultDevice(enumerator, win32.FlowRender, win32.RoleConsole)
		if errors.Is(err, win32.ErrNotFound) {
			return nil
		}
		if err != nil {
			return fmt.Errorf("find speakers: %w", err)
		}
		defer device.Release()
		muted, err := setMute(device, true)
		if err != nil || !muted {
			return err
		}
		id, err = win32.DeviceID(device)
		if err != nil {
			// Without the ID they couldn't be unmuted later.
			_, undo := setMute(device, false)
			return errors.Join(err, undo)
		}
		return nil
	})
	if err != nil || id == "" {
		return nil, err
	}
	return func() error { return unmute(id) }, nil
}

func unmute(id string) error {
	name, err := windows.UTF16PtrFromString(id)
	if err != nil {
		return fmt.Errorf("find muted speakers: %w", err)
	}
	return win32.WithDeviceEnumerator(func(enumerator *win32.Object) error {
		var device *win32.Object
		if err := enumerator.Call(win32.EnumeratorGetDevice, uintptr(unsafe.Pointer(name)), uintptr(unsafe.Pointer(&device))); err != nil {
			return fmt.Errorf("find muted speakers: %w", err)
		}
		defer device.Release()
		_, err := setMute(device, false)
		return err
	})
}

// setMute mutes or unmutes a device. changed is false if it was like that
// before.
func setMute(device *win32.Object, mute bool) (changed bool, err error) {
	volume, err := endpointVolume(device)
	if err != nil {
		return false, err
	}
	defer volume.Release()
	var was int32
	if err := volume.Call(volumeGetMute, uintptr(unsafe.Pointer(&was))); err != nil {
		return false, fmt.Errorf("read mute: %w", err)
	}
	if (was != 0) == mute {
		return false, nil
	}
	var on uintptr
	if mute {
		on = 1
	}
	if err := volume.Call(volumeSetMute, on, 0); err != nil {
		return false, fmt.Errorf("set mute: %w", err)
	}
	return true, nil
}

// endpointVolume opens a device's volume control. The caller releases it.
func endpointVolume(device *win32.Object) (*win32.Object, error) {
	var volume *win32.Object
	err := device.Call(win32.DeviceActivate, uintptr(unsafe.Pointer(&idEndpointVolume)), win32.ClsctxAll, 0, uintptr(unsafe.Pointer(&volume)))
	if err != nil {
		return nil, fmt.Errorf("open volume: %w", err)
	}
	return volume, nil
}
