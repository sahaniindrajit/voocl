// Package cleanup turns raw transcripts into the text the speaker meant to
// type, using a language model.
//
// It owns the prompts and the checks on what comes back. The model itself is
// behind the Completer interface, which each provider implements. Raw style
// never reaches this package.
package cleanup
