package parakeet

import (
	"fmt"
	"path/filepath"

	"golang.org/x/sys/windows"
)

// openLibrary loads the library (LoadLibraryEx).
func openLibrary(dir string) (uintptr, error) {
	// Windows has an onnxruntime.dll of its own in System32, which doesn't fit.
	// Loading ours first by its full path makes sure it's the one that's used.
	const flags = windows.LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR | windows.LOAD_LIBRARY_SEARCH_SYSTEM32
	var lib windows.Handle
	for _, name := range []string{"onnxruntime.dll", "sherpa-onnx-c-api.dll"} {
		var err error
		if lib, err = windows.LoadLibraryEx(filepath.Join(dir, name), 0, flags); err != nil {
			return 0, fmt.Errorf("%s: %w", name, err)
		}
	}
	return uintptr(lib), nil
}

func findSymbol(lib uintptr, name string) (uintptr, error) {
	return windows.GetProcAddress(windows.Handle(lib), name)
}
