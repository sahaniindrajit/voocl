// Package localmodel downloads the files for transcribing on this computer:
// the Parakeet model and the sherpa-onnx runtime that runs it.
//
// Every file is pinned to a version and checked against a SHA-256 checksum
// before it's used. Interrupted downloads continue where they stopped.
package localmodel
