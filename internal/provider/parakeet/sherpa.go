package parakeet

import (
	"errors"
	"fmt"
	"path/filepath"
	"runtime"
	"unsafe"

	"github.com/ebitengine/purego"
)

// The types below mirror the C API of sherpa-onnx (c-api.h) for the version
// pinned in package localmodel. Check them against the header when updating.

// cString is a NUL-terminated string. nil means "not set".
type cString *byte

func newCString(s string) cString {
	b := append([]byte(s), 0)
	return &b[0]
}

func goString(p cString) string {
	if p == nil {
		return ""
	}
	n := 0
	for *(*byte)(unsafe.Add(unsafe.Pointer(p), n)) != 0 { //nolint:gosec // C string of the library
		n++
	}
	return string(unsafe.Slice((*byte)(p), n)) //nolint:gosec // C string of the library
}

type featureConfig struct {
	sampleRate, featureDim int32
}

type modelConfig struct {
	transducer struct{ encoder, decoder, joiner cString }
	_          [2]cString // paraformer, nemo_ctc
	_          struct {   // whisper
		_ [4]cString
		_ [3]int32
	}
	_          cString // tdnn
	tokens     cString
	numThreads int32
	_          int32 // debug
	provider   cString
	modelType  cString
	_          [3]cString // modeling_unit, bpe_vocab, telespeech_ctc
	_          struct {   // sense_voice
		_ [2]cString
		_ int32
	}
	_ [5]cString // moonshine
	_ [2]cString // fire_red_asr
	_ [2]cString // dolphin, zipformer_ctc
	_ struct {   // canary
		_ [4]cString
		_ int32
	}
	_ [3]cString // wenet_ctc, omnilingual, medasr
	_ struct {   // funasr_nano
		_ [6]cString
		_ int32
		_ [2]float32
		_ int32
		_ cString
		_ int32
		_ cString
	}
	_ cString  // fire_red_asr_ctc
	_ struct { // qwen3_asr
		_ [4]cString
		_ [2]int32
		_ [2]float32
		_ int32
		_ cString
	}
	_ struct { // cohere_transcribe
		_ [3]cString
		_ [2]int32
	}
}

type recognizerConfig struct {
	feature featureConfig
	model   modelConfig
	_       struct { // lm_config
		_ cString
		_ float32
	}
	decodingMethod cString
	_              int32      // max_active_paths
	_              cString    // hotwords_file
	_              float32    // hotwords_score
	_              [2]cString // rule_fsts, rule_fars
	_              float32    // blank_penalty
	_              [3]cString // hr
}

type recognizerResult struct {
	text cString
	// More fields follow that aren't used here.
}

// sherpa holds the functions of the loaded library.
type sherpa struct {
	version           func() cString
	createRecognizer  func(*recognizerConfig) uintptr
	destroyRecognizer func(uintptr)
	createStream      func(recognizer uintptr) uintptr
	destroyStream     func(uintptr)
	acceptWaveform    func(stream uintptr, sampleRate int32, samples *float32, n int32)
	decode            func(recognizer, stream uintptr)
	result            func(stream uintptr) *recognizerResult
	destroyResult     func(*recognizerResult)
}

// loadSherpa loads the library from dir. It stays loaded until the process
// ends, because its worker threads can't be stopped safely.
func loadSherpa(dir string) (*sherpa, error) {
	lib, err := openLibrary(dir)
	if err != nil {
		return nil, fmt.Errorf("load speech runtime: %w", err)
	}
	var s sherpa
	for name, fn := range map[string]any{
		"SherpaOnnxGetVersionStr":                  &s.version,
		"SherpaOnnxCreateOfflineRecognizer":        &s.createRecognizer,
		"SherpaOnnxDestroyOfflineRecognizer":       &s.destroyRecognizer,
		"SherpaOnnxCreateOfflineStream":            &s.createStream,
		"SherpaOnnxDestroyOfflineStream":           &s.destroyStream,
		"SherpaOnnxAcceptWaveformOffline":          &s.acceptWaveform,
		"SherpaOnnxDecodeOfflineStream":            &s.decode,
		"SherpaOnnxGetOfflineStreamResult":         &s.result,
		"SherpaOnnxDestroyOfflineRecognizerResult": &s.destroyResult,
	} {
		addr, err := findSymbol(lib, name)
		if err != nil {
			return nil, fmt.Errorf("load speech runtime: %s: %w", name, err)
		}
		purego.RegisterFunc(fn, addr)
	}
	return &s, nil
}

// recognizer is a loaded model. It isn't safe for concurrent use.
type recognizer struct {
	lib    *sherpa
	handle uintptr
}

func (s *sherpa) newRecognizer(modelDir string, threads int) (*recognizer, error) {
	file := func(name string) cString { return newCString(filepath.Join(modelDir, name)) }
	var c recognizerConfig
	c.feature = featureConfig{sampleRate: sampleRate, featureDim: 80}
	c.model.transducer.encoder = file("encoder.int8.onnx")
	c.model.transducer.decoder = file("decoder.int8.onnx")
	c.model.transducer.joiner = file("joiner.int8.onnx")
	c.model.tokens = file("tokens.txt")
	c.model.numThreads = int32(threads) //nolint:gosec // a handful of threads
	c.model.provider = newCString("cpu")
	c.model.modelType = newCString("nemo_transducer")
	c.decodingMethod = newCString("greedy_search")
	handle := s.createRecognizer(&c)
	runtime.KeepAlive(&c)
	if handle == 0 {
		return nil, errors.New("load speech model: the runtime rejected it")
	}
	return &recognizer{lib: s, handle: handle}, nil
}

// transcribe returns the text of samples between -1 and 1.
func (r *recognizer) transcribe(samples []float32) (string, error) {
	if len(samples) == 0 {
		return "", nil
	}
	stream := r.lib.createStream(r.handle)
	if stream == 0 {
		return "", errors.New("create stream")
	}
	defer r.lib.destroyStream(stream)
	r.lib.acceptWaveform(stream, sampleRate, &samples[0], int32(len(samples))) //nolint:gosec // chunks are short
	r.lib.decode(r.handle, stream)
	res := r.lib.result(stream)
	if res == nil {
		return "", errors.New("no result")
	}
	defer r.lib.destroyResult(res)
	return goString(res.text), nil
}

func (r *recognizer) close() {
	r.lib.destroyRecognizer(r.handle)
	r.handle = 0
}
