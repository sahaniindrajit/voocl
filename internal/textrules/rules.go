package textrules

import (
	"slices"
	"strings"
)

// Word is a dictionary entry: a name or term to spell exactly like this.
type Word struct {
	ID   int64
	Word string
	// SoundsLike is what transcription tends to make of it. Optional.
	SoundsLike string
}

// Snippet replaces a spoken trigger with longer text.
type Snippet struct {
	ID          int64
	Trigger     string
	Replacement string
}

type rule struct {
	phrase      phrase
	replacement string
}

// Rules is a set of rules ready to be applied. It's safe for concurrent use.
type Rules struct {
	words    []rule
	snippets []rule
}

// Compile prepares rules for use. Entries without any letters or digits are
// skipped.
func Compile(words []Word, snippets []Snippet) *Rules {
	var r Rules
	for _, w := range words {
		// The word itself is a rule too, to fix its capitalization.
		for _, from := range []string{w.SoundsLike, w.Word} {
			if p, ok := parsePhrase(from); ok {
				r.words = append(r.words, rule{p, w.Word})
			}
		}
	}
	for _, s := range snippets {
		if p, ok := parsePhrase(s.Trigger); ok {
			r.snippets = append(r.snippets, rule{p, s.Replacement})
		}
	}
	for _, rules := range [][]rule{r.words, r.snippets} {
		// Longer phrases win over shorter ones that start the same.
		slices.SortStableFunc(rules, func(a, b rule) int { return len(b.phrase.words) - len(a.phrase.words) })
	}
	return &r
}

// Apply corrects dictionary words, then expands snippets.
func (r *Rules) Apply(text string) string {
	text = replaceAll(text, r.words)
	if s, ok := wholeText(text, r.snippets); ok {
		return s
	}
	return replaceAll(text, r.snippets)
}

// wholeText returns the replacement of the snippet that text consists of.
// Punctuation that cleanup added around it is dropped.
func wholeText(text string, rules []rule) (string, bool) {
	tokens := tokenize(text)
	if len(tokens) == 0 {
		return "", false
	}
	for _, r := range rules {
		start, end, ok := r.phrase.match(text, tokens, 0)
		if ok && strings.Trim(text[:start]+text[end:], " \t\r\n.,;:!?\"'“”‘’") == "" {
			return r.replacement, true
		}
	}
	return "", false
}

func replaceAll(text string, rules []rule) string {
	if len(rules) == 0 {
		return text
	}
	tokens := tokenize(text)
	var b strings.Builder
	done := 0 // text before this offset is written
	for i := 0; i < len(tokens); {
		matched := false
		for _, r := range rules {
			start, end, ok := r.phrase.match(text, tokens, i)
			if !ok || start < done {
				continue
			}
			b.WriteString(text[done:start])
			b.WriteString(r.replacement)
			done = end
			i += len(r.phrase.words)
			matched = true
			break
		}
		if !matched {
			i++
		}
	}
	b.WriteString(text[done:])
	return b.String()
}
