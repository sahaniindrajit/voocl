package mute

import (
	"errors"
	"fmt"
	"runtime"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Windows' Core Audio interfaces, and the positions of the used methods in
// them.
var (
	classDeviceEnumerator = windows.GUID{Data1: 0xBCDE0395, Data2: 0xE52F, Data3: 0x467C, Data4: [8]byte{0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E}}
	idDeviceEnumerator    = windows.GUID{Data1: 0xA95664D2, Data2: 0x9614, Data3: 0x4F35, Data4: [8]byte{0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6}}
	idEndpointVolume      = windows.GUID{Data1: 0x5CDF2C82, Data2: 0x841E, Data3: 0x4546, Data4: [8]byte{0x97, 0x22, 0x0C, 0xF7, 0x40, 0x78, 0x22, 0x9A}}

	procCoCreateInstance = windows.NewLazySystemDLL("ole32.dll").NewProc("CoCreateInstance")
)

const (
	methodRelease = 2 // of every interface

	enumeratorGetDefault = 4
	enumeratorGetDevice  = 5
	deviceActivate       = 3
	deviceGetID          = 5
	volumeSetMute        = 14
	volumeGetMute        = 15

	clsctxAll = 0x17
	// errNotFound means there are no speakers (ERROR_NOT_FOUND as HRESULT).
	errNotFound = windows.Errno(0x80070490)
)

// object is a COM object: a pointer to its table of methods.
type object struct{ methods *[volumeGetMute + 1]uintptr }

// call calls a method. Pointers converted in the argument list stay valid
// during the call.
//
//go:uintptrescapes
func (o *object) call(method int, args ...uintptr) error {
	all := append([]uintptr{uintptr(unsafe.Pointer(o))}, args...)
	r, _, _ := syscall.SyscallN(o.methods[method], all...)
	return result(r)
}

func (o *object) release() {
	_, _, _ = syscall.SyscallN(o.methods[methodRelease], uintptr(unsafe.Pointer(o)))
} // returns a count

// result turns an HRESULT into an error.
func result(r uintptr) error {
	if int32(r) < 0 {
		return windows.Errno(uint32(r))
	}
	return nil
}

// muteSpeakers mutes the default speakers (IAudioEndpointVolume). It keeps
// their ID, so restore finds them even if others are the default by then.
func muteSpeakers() (restore func() error, err error) {
	var id string
	err = withEnumerator(func(enumerator *object) error {
		const render, console = 0, 0
		var device *object
		err := enumerator.call(enumeratorGetDefault, render, console, uintptr(unsafe.Pointer(&device)))
		if errors.Is(err, errNotFound) {
			return nil
		}
		if err != nil {
			return fmt.Errorf("find speakers: %w", err)
		}
		defer device.release()
		muted, err := setMute(device, true)
		if err != nil || !muted {
			return err
		}
		id, err = deviceID(device)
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
	return withEnumerator(func(enumerator *object) error {
		var device *object
		if err := enumerator.call(enumeratorGetDevice, uintptr(unsafe.Pointer(name)), uintptr(unsafe.Pointer(&device))); err != nil {
			return fmt.Errorf("find muted speakers: %w", err)
		}
		defer device.release()
		_, err := setMute(device, false)
		return err
	})
}

// withEnumerator calls f with the list of sound devices.
func withEnumerator(f func(enumerator *object) error) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	// Fails if the thread uses COM in another way already, which is fine too.
	// S_FALSE means it's ready already, and has to be undone like success.
	if err := windows.CoInitializeEx(0, windows.COINIT_MULTITHREADED); err == nil || errors.Is(err, windows.Errno(windows.S_FALSE)) {
		defer windows.CoUninitialize()
	}
	var enumerator *object
	r, _, _ := procCoCreateInstance.Call(uintptr(unsafe.Pointer(&classDeviceEnumerator)), 0, clsctxAll,
		uintptr(unsafe.Pointer(&idDeviceEnumerator)), uintptr(unsafe.Pointer(&enumerator)))
	if err := result(r); err != nil {
		return fmt.Errorf("list sound devices: %w", err)
	}
	defer enumerator.release()
	return f(enumerator)
}

// setMute mutes or unmutes a device. changed is false if it was like that
// before.
func setMute(device *object, mute bool) (changed bool, err error) {
	var volume *object
	err = device.call(deviceActivate, uintptr(unsafe.Pointer(&idEndpointVolume)), clsctxAll, 0, uintptr(unsafe.Pointer(&volume)))
	if err != nil {
		return false, fmt.Errorf("open volume: %w", err)
	}
	defer volume.release()
	var was int32
	if err := volume.call(volumeGetMute, uintptr(unsafe.Pointer(&was))); err != nil {
		return false, fmt.Errorf("read mute: %w", err)
	}
	if (was != 0) == mute {
		return false, nil
	}
	var on uintptr
	if mute {
		on = 1
	}
	if err := volume.call(volumeSetMute, on, 0); err != nil {
		return false, fmt.Errorf("set mute: %w", err)
	}
	return true, nil
}

func deviceID(device *object) (string, error) {
	var id *uint16
	if err := device.call(deviceGetID, uintptr(unsafe.Pointer(&id))); err != nil {
		return "", fmt.Errorf("read device ID: %w", err)
	}
	defer windows.CoTaskMemFree(unsafe.Pointer(id))
	return windows.UTF16PtrToString(id), nil
}
