// Package cleanup turns raw transcripts into the text the speaker meant to
// type, using a language model, or fixed rules in Local mode.
//
// It owns the prompts and the checks on what comes back. The model itself is
// behind the Completer interface, which each provider implements. Rules
// removes fillers and stutters without a model. Raw style never reaches this
// package.
package cleanup
