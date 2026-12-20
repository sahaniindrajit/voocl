package provider

import "time"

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

// CompletionRequest asks a language model for one reply.
type CompletionRequest struct {
	// System holds the instructions and User the text to work on.
	System string
	User   string
	// MaxTokens limits the length of the reply.
	MaxTokens int
	// Timeout covers the whole call, including a retry.
	Timeout time.Duration
}

// Completion is a language model's reply.
type Completion struct {
	Text         string
	Model        string
	InputTokens  int
	OutputTokens int
}
