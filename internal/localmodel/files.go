package localmodel

import "runtime"

// download is a file to fetch and verify.
type download struct {
	url    string
	size   int64
	sha256 string
}

// file is a file of the model, in the model's folder.
type file struct {
	name string
	download
}

// archive is a .tar.bz2 file that some files are taken from.
type archive struct {
	download
	// files maps the names to extract to their sizes.
	files map[string]int64
}

// bundle is everything that has to be installed.
type bundle struct {
	modelDir, runtimeDir string
	model                []file
	// modelFallback has the same model files in one archive, for when their
	// normal source doesn't work.
	modelFallback archive
	runtime       archive
}

const (
	modelDir   = "parakeet-tdt-0.6b-v2-int8"
	runtimeDir = "sherpa-onnx-1.13.8"

	modelSource   = "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/resolve/84b478d541cdbf0c296a7ab5f1e20a6f8f998114/"
	runtimeSource = "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
)

func modelFiles() []file {
	return []file{
		{"encoder.int8.onnx", download{modelSource + "encoder.int8.onnx", 652282309, "92a10bd9c23936ea0566c29f963bc57c2a5df4261b6a8921c39abea66557ca8b"}},
		{"decoder.int8.onnx", download{modelSource + "decoder.int8.onnx", 7257753, "4d097bae3bac5c96018d5293ba39f1b657296102b142affda40378f38b020f41"}},
		{"joiner.int8.onnx", download{modelSource + "joiner.int8.onnx", 1739080, "77a29f3e5ac7d37074e0af465391b80f314015d5b97f0f90c6c7767f1d56f428"}},
		{"tokens.txt", download{modelSource + "tokens.txt", 9384, "ec182b70dd42113aff6c5372c75cac58c952443eb22322f57bbd7f53977d497d"}},
	}
}

// runtimes holds the runtime per operating system and processor. Package
// parakeet mirrors its C API, so check that when changing the version.
func runtimes() map[string]archive {
	return map[string]archive{
		"windows/amd64": {
			download{runtimeSource + "v1.13.8/sherpa-onnx-v1.13.8-win-x64-shared-MT-Release-no-tts-lib.tar.bz2", 7536080, "a1253e665c4f236119c443c8932a8acfca32a546c78c05962d483c9a0eae21b7"},
			map[string]int64{"onnxruntime.dll": 17799168, "sherpa-onnx-c-api.dll": 3249664},
		},
		"linux/amd64": {
			download{runtimeSource + "v1.13.8/sherpa-onnx-v1.13.8-linux-x64-shared-no-tts-lib.tar.bz2", 9249201, "bf2d998c8b07012cd5098f3b92673bc1333fd9b927767d7cb664be8190d8bc0b"},
			map[string]int64{"libonnxruntime.so": 27026609, "libsherpa-onnx-c-api.so": 3626056},
		},
		"darwin/arm64": {
			download{runtimeSource + "v1.13.8/sherpa-onnx-v1.13.8-osx-arm64-shared-no-tts-lib.tar.bz2", 8292111, "f3e0cbd86cc3f38dad30c97921b40e9a8bcc6f2c943777eb76ad77176993e417"},
			map[string]int64{"libonnxruntime.dylib": 28775120, "libsherpa-onnx-c-api.dylib": 2999920},
		},
		"darwin/amd64": {
			download{runtimeSource + "v1.13.8/sherpa-onnx-v1.13.8-osx-x64-shared-no-tts-lib.tar.bz2", 9538955, "c4d94cce92b6e04df1f17d247c3ac4e61b21359be80e940a0408e039e36a4d7e"},
			map[string]int64{"libonnxruntime.dylib": 32315856, "libsherpa-onnx-c-api.dylib": 3249776},
		},
	}
}

// pinned returns the files for this computer. ok is false if there's no
// runtime for it.
func pinned() (b bundle, ok bool) {
	rt, ok := runtimes()[runtime.GOOS+"/"+runtime.GOARCH]
	model := modelFiles()
	sizes := map[string]int64{}
	for _, f := range model {
		sizes[f.name] = f.size
	}
	return bundle{
		modelDir: modelDir, runtimeDir: runtimeDir,
		model: model,
		modelFallback: archive{
			download{runtimeSource + "asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2", 482440461, "6fc4426b54aa549a0019b8a75b8dea59164e71790a37ac56a045ad57f915f714"},
			sizes,
		},
		runtime: rt,
	}, ok
}
