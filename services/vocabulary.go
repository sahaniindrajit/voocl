package services

import (
	"context"

	"github.com/sahaniindrajit/voocl/internal/textrules"
)

// Vocabulary manages the dictionary and the snippets.
type Vocabulary struct{ Base }

// Word is a dictionary entry. ID is 0 for a new one.
type Word struct {
	ID         int64  `json:"id"`
	Word       string `json:"word"`
	SoundsLike string `json:"soundsLike"`
}

// Snippet is a spoken phrase and the text it's replaced with. ID is 0 for a
// new one.
type Snippet struct {
	ID          int64  `json:"id"`
	Trigger     string `json:"trigger"`
	Replacement string `json:"replacement"`
}

// Words returns the dictionary in alphabetical order.
func (v *Vocabulary) Words(ctx context.Context) ([]Word, error) {
	words, err := v.engine.Words(ctx)
	list := make([]Word, 0, len(words))
	for _, w := range words {
		list = append(list, Word(w))
	}
	return list, v.message(err)
}

// SaveWord adds or changes a word.
func (v *Vocabulary) SaveWord(ctx context.Context, w Word) (Word, error) {
	saved, err := v.engine.SaveWord(ctx, textrules.Word(w))
	return Word(saved), v.message(err)
}

// DeleteWord removes a word.
func (v *Vocabulary) DeleteWord(ctx context.Context, id int64) error {
	return v.message(v.engine.DeleteWord(ctx, id))
}

// Snippets returns the snippets in alphabetical order.
func (v *Vocabulary) Snippets(ctx context.Context) ([]Snippet, error) {
	snippets, err := v.engine.Snippets(ctx)
	list := make([]Snippet, 0, len(snippets))
	for _, s := range snippets {
		list = append(list, Snippet(s))
	}
	return list, v.message(err)
}

// SaveSnippet adds or changes a snippet.
func (v *Vocabulary) SaveSnippet(ctx context.Context, s Snippet) (Snippet, error) {
	saved, err := v.engine.SaveSnippet(ctx, textrules.Snippet(s))
	return Snippet(saved), v.message(err)
}

// DeleteSnippet removes a snippet.
func (v *Vocabulary) DeleteSnippet(ctx context.Context, id int64) error {
	return v.message(v.engine.DeleteSnippet(ctx, id))
}
