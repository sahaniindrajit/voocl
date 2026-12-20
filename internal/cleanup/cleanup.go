package cleanup

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/sahaniindrajit/voocl/internal/provider"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// ErrUnusable is returned when the model's reply can't be the cleaned-up
// dictation. The raw transcript is the better choice then.
var ErrUnusable = errors.New("cleanup result is unusable")

// timeout is how long cleanup may take for a short dictation.
const timeout = 15 * time.Second

// Options control how a transcript is cleaned up.
type Options struct {
	// Style is settings.StyleClean or settings.StyleFormal.
	Style settings.Style
	// Dictionary holds words to spell exactly as written.
	Dictionary []string
	// Programming turns spoken code into code, such as "userName".
	Programming bool
	// TranslateTo is the name of the language to write in, such as "Spanish".
	// Empty keeps the speaker's language.
	TranslateTo string
}

// Result is cleaned-up text and what it took to make it.
type Result struct {
	Text         string
	Model        string
	InputTokens  int
	OutputTokens int
}

// Completer sends one request to a language model.
type Completer interface {
	Complete(ctx context.Context, req provider.CompletionRequest) (provider.Completion, error)
}

// Cleaner cleans up transcripts with a language model.
type Cleaner struct {
	model Completer
}

// New returns a Cleaner that uses model.
func New(model Completer) *Cleaner { return &Cleaner{model: model} }

// Prepare lets the model get ready while the user is still speaking, if it can.
func (c *Cleaner) Prepare(ctx context.Context) {
	if p, ok := c.model.(interface{ Prepare(ctx context.Context) }); ok {
		p.Prepare(ctx)
	}
}

// Clean cleans up text in the given style.
func (c *Cleaner) Clean(ctx context.Context, text string, opts Options) (Result, error) {
	words := len(strings.Fields(text))
	perWord := 4
	if opts.TranslateTo != "" {
		perWord = 12 // some writing systems take many more tokens than English
	}
	res, err := c.model.Complete(ctx, provider.CompletionRequest{
		System: systemPrompt(opts),
		User:   userMessage(text),
		// A cleaned-up text is about as long as the original. A word is one
		// to two tokens; the rest is room for numbers, names and lists.
		MaxTokens: 256 + perWord*words,
		Timeout:   timeout + time.Duration(words)*20*time.Millisecond,
	})
	if err != nil {
		return Result{}, fmt.Errorf("clean up: %w", err)
	}
	out := tidy(res.Text)
	if err := check(text, out); err != nil {
		return Result{}, err
	}
	return Result{Text: out, Model: res.Model, InputTokens: res.InputTokens, OutputTokens: res.OutputTokens}, nil
}

// tidy removes wrapping the model sometimes adds in spite of the prompt.
func tidy(text string) string {
	return strings.TrimSpace(tagRemover.Replace(text))
}

// check rejects replies that can't be an edited version of the dictation: an
// empty reply to a real sentence, or a much longer one, which means the model
// answered the dictation instead of editing it.
func check(in, out string) error {
	inLen, outLen := utf8.RuneCountInString(in), utf8.RuneCountInString(out)
	const fillerWords = 6 // more words than this are more than "um, you know"
	switch {
	case out == "" && len(strings.Fields(in)) > fillerWords:
		return fmt.Errorf("%w: empty", ErrUnusable)
	case outLen > 2*inLen+80:
		return fmt.Errorf("%w: much longer than the transcript", ErrUnusable)
	}
	return nil
}
