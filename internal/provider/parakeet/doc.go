// Package parakeet transcribes on this computer with NVIDIA's Parakeet model,
// run by sherpa-onnx.
//
// The model needs over 1 GB of memory and doesn't give all of it back when
// it's unloaded. So it runs in a helper process: Voocl's own executable,
// started with WorkerArg. Ending that process frees everything, and a crash
// in the runtime can't take the app down. The app sends it audio over stdin
// and reads the text from stdout, so nothing is written to disk.
package parakeet
