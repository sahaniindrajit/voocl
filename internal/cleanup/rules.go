package cleanup

import (
	"context"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Rules cleans up transcripts without a language model, for Local mode: it
// removes filler words, stutters and false starts, applies clear corrections
// ("no wait", "scratch that"), and fixes capital letters and the spacing around
// punctuation. It doesn't change any other word, so Clean and Formal are the
// same here.
type Rules struct{}

// Clean cleans up text. It never fails.
func (Rules) Clean(_ context.Context, text string, _ Options) (Result, error) {
	return Result{Text: CleanWithRules(text)}, nil
}

// CleanWithRules is what Rules does to text.
func CleanWithRules(text string) string {
	lines := strings.Split(text, "\n")
	for i, line := range lines {
		lines[i] = cleanLine(line)
	}
	return strings.TrimSpace(strings.Join(lines, "\n"))
}

func cleanLine(line string) string {
	words := splitWords(line)
	words = dropFillers(words)
	words = applyCorrections(words)
	words = dropFalseStarts(words)
	words = dropRepeats(words)
	words = dropRepeatedPhrases(words)
	capitalize(words)
	parts := make([]string, len(words))
	for i, w := range words {
		parts[i] = w.lead + w.core + w.trail
	}
	return strings.Join(parts, " ")
}

// word is a word with the punctuation attached to it, such as `"Hello,`. A
// field of punctuation only has an empty core.
type word struct {
	lead, core, trail string
}

// joining is punctuation that belongs to the word before it.
const joining = ",.;:!?…"

// splitWords splits a line into words, and moves punctuation that stands
// alone ("hello , world") onto the word before it.
func splitWords(line string) []word {
	var words []word
	for _, f := range strings.Fields(line) {
		start := strings.IndexFunc(f, isWordRune)
		if start < 0 {
			if n := len(words); n > 0 && strings.Trim(f, joining) == "" {
				words[n-1].trail += f
				continue
			}
			words = append(words, word{trail: f})
			continue
		}
		end := strings.LastIndexFunc(f, isWordRune)
		_, size := utf8.DecodeRuneInString(f[end:])
		words = append(words, word{lead: f[:start], core: f[start : end+size], trail: f[end+size:]})
	}
	if n := len(words); n > 0 {
		words[n-1].trail = strings.TrimRight(words[n-1].trail, ",;:")
	}
	return words
}

func isWordRune(r rune) bool { return unicode.IsLetter(r) || unicode.IsDigit(r) }

// endsSentence reports whether punctuation ends a sentence.
func endsSentence(trail string) bool {
	trail = strings.TrimRight(trail, `"')]}”’`)
	return trail != "" && strings.ContainsAny(trail[len(trail)-1:], ".!?") || strings.HasSuffix(trail, "…")
}

// capitalize starts the line and every sentence with a capital letter, and
// writes the word "I" as a capital. Words with capitals of their own, such
// as "iPhone", stay as they are.
func capitalize(words []word) {
	start := true
	for i := range words {
		w := &words[i]
		if w.core == "" {
			start = start || endsSentence(w.trail)
			continue
		}
		lower := strings.ToLower(w.core) == w.core
		isI := w.core == "i" || strings.HasPrefix(w.core, "i'") || strings.HasPrefix(w.core, "i’")
		if lower && (start || isI) {
			r, size := utf8.DecodeRuneInString(w.core)
			w.core = string(unicode.ToUpper(r)) + w.core[size:]
		}
		start = endsSentence(w.trail)
	}
}
