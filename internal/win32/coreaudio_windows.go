package win32

import (
	"errors"
	"fmt"
	"runtime"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Windows' Core Audio device list (IMMDeviceEnumerator).
var (
	classDeviceEnumerator = windows.GUID{Data1: 0xBCDE0395, Data2: 0xE52F, Data3: 0x467C, Data4: [8]byte{0x8E, 0x3D, 0xC4, 0x57, 0x92, 0x91, 0x69, 0x2E}}
	idDeviceEnumerator    = windows.GUID{Data1: 0xA95664D2, Data2: 0x9614, Data3: 0x4F35, Data4: [8]byte{0xA7, 0x46, 0xDE, 0x8D, 0xB6, 0x36, 0x17, 0xE6}}

	procCoCreateInstance = windows.NewLazySystemDLL("ole32.dll").NewProc("CoCreateInstance")
)

// Positions of the used methods in Core Audio interfaces.
const (
	methodRelease = 2 // of every interface

	EnumeratorGetDefault = 4 // IMMDeviceEnumerator::GetDefaultAudioEndpoint
	EnumeratorGetDevice  = 5 // IMMDeviceEnumerator::GetDevice
	DeviceActivate       = 3 // IMMDevice::Activate
	deviceGetID          = 5 // IMMDevice::GetId
)

// Data flows and roles of GetDefaultAudioEndpoint (EDataFlow, ERole).
const (
	FlowRender  = 0
	FlowCapture = 1

	RoleConsole        = 0
	RoleCommunications = 2
)

// ClsctxAll lets COM create an object in any context (CLSCTX_ALL).
const ClsctxAll = 0x17

// ErrNotFound means there's no such device (ERROR_NOT_FOUND as HRESULT).
const ErrNotFound = windows.Errno(0x80070490)

// Object is a COM object: a pointer to its table of methods.
type Object struct{ methods *[32]uintptr }

// Call calls a method. Pointers converted in the argument list stay valid
// during the call.
//
//go:uintptrescapes
func (o *Object) Call(method int, args ...uintptr) error {
	all := append([]uintptr{uintptr(unsafe.Pointer(o))}, args...)
	r, _, _ := syscall.SyscallN(o.methods[method], all...)
	return result(r)
}

// Release lets go of the object.
func (o *Object) Release() {
	_, _, _ = syscall.SyscallN(o.methods[methodRelease], uintptr(unsafe.Pointer(o)))
} // returns a count

// result turns an HRESULT into an error.
func result(r uintptr) error {
	if int32(r) < 0 {
		return windows.Errno(uint32(r))
	}
	return nil
}

// WithDeviceEnumerator calls f with the list of sound devices, on a thread
// that's ready for COM.
func WithDeviceEnumerator(f func(enumerator *Object) error) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	// Fails if the thread uses COM in another way already, which is fine too.
	// S_FALSE means it's ready already, and has to be undone like success.
	if err := windows.CoInitializeEx(0, windows.COINIT_MULTITHREADED); err == nil || errors.Is(err, windows.Errno(windows.S_FALSE)) {
		defer windows.CoUninitialize()
	}
	var enumerator *Object
	r, _, _ := procCoCreateInstance.Call(uintptr(unsafe.Pointer(&classDeviceEnumerator)), 0, ClsctxAll,
		uintptr(unsafe.Pointer(&idDeviceEnumerator)), uintptr(unsafe.Pointer(&enumerator)))
	if err := result(r); err != nil {
		return fmt.Errorf("list sound devices: %w", err)
	}
	defer enumerator.Release()
	return f(enumerator)
}

// DefaultDevice returns the default device for a data flow and role. It
// returns ErrNotFound if there's none. The caller releases the device.
func DefaultDevice(enumerator *Object, flow, role int) (*Object, error) {
	var device *Object
	if err := enumerator.Call(EnumeratorGetDefault, uintptr(flow), uintptr(role), uintptr(unsafe.Pointer(&device))); err != nil {
		return nil, err
	}
	return device, nil
}

// DeviceID returns a device's endpoint ID, such as
// "{0.0.1.00000000}.{6a1c…}".
func DeviceID(device *Object) (string, error) {
	var id *uint16
	if err := device.Call(deviceGetID, uintptr(unsafe.Pointer(&id))); err != nil {
		return "", fmt.Errorf("read device ID: %w", err)
	}
	defer windows.CoTaskMemFree(unsafe.Pointer(id))
	return windows.UTF16PtrToString(id), nil
}

// DefaultMicrophones returns the endpoint IDs of the default microphones for
// communications and for everything else, in that order, without the ones
// that aren't set. Windows makes a headset the communications default when
// it's plugged in.
func DefaultMicrophones() ([]string, error) {
	var ids []string
	err := WithDeviceEnumerator(func(enumerator *Object) error {
		for _, role := range []int{RoleCommunications, RoleConsole} {
			device, err := DefaultDevice(enumerator, FlowCapture, role)
			if errors.Is(err, ErrNotFound) {
				continue
			}
			if err != nil {
				return fmt.Errorf("find default microphone: %w", err)
			}
			id, err := DeviceID(device)
			device.Release()
			if err != nil {
				return err
			}
			ids = append(ids, id)
		}
		return nil
	})
	return ids, err
}
