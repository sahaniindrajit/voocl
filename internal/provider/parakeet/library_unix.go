//go:build !windows

package parakeet

import (
	"path/filepath"
	"runtime"

	"github.com/ebitengine/purego"
)

// openLibrary loads the library. It finds onnxruntime next to itself.
func openLibrary(dir string) (uintptr, error) {
	name := "libsherpa-onnx-c-api.so"
	if runtime.GOOS == "darwin" {
		name = "libsherpa-onnx-c-api.dylib"
	}
	return purego.Dlopen(filepath.Join(dir, name), purego.RTLD_NOW|purego.RTLD_LOCAL)
}

func findSymbol(lib uintptr, name string) (uintptr, error) { return purego.Dlsym(lib, name) }
