// Package provider holds what all transcription and cleanup providers share:
// the data they exchange with the session, their error type, and an HTTP
// helper with the retry rules from docs/SPEC.md §4.
//
// Each provider lives in its own subpackage and never imports another one.
package provider
