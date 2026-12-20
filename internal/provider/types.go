package provider

import "github.com/sahaniindrajit/voocl/internal/settings"

// TranscribeOptions are passed to a transcriber.
type TranscribeOptions struct {
	// Dictionary holds words to use as vocabulary hints.
	Dictionary []string
}

// Transcript is the result of transcription.
type Transcript struct {
	Text  string
	Model string
}

// CleanOptions are passed to a cleaner.
type CleanOptions struct {
	Style settings.Style
	// Dictionary holds words to spell exactly as written.
	Dictionary []string
}

// CleanResult is the result of cleanup.
type CleanResult struct {
	Text         string
	Model        string
	InputTokens  int
	OutputTokens int
}
