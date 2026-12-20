package textrules

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// token is a run of letters and digits in a text.
type token struct {
	start, end int
	word       string // lowercase
}

func tokenize(text string) []token {
	var tokens []token
	start := -1
	for i, r := range text {
		isWord := unicode.IsLetter(r) || unicode.IsDigit(r) || unicode.IsMark(r)
		switch {
		case isWord && start < 0:
			start = i
		case !isWord && start >= 0:
			tokens = append(tokens, token{start, i, strings.ToLower(text[start:i])})
			start = -1
		}
	}
	if start >= 0 {
		tokens = append(tokens, token{start, len(text), strings.ToLower(text[start:])})
	}
	return tokens
}

// phrase is something to look for: words in order, whatever their case and
// the spacing between them. Symbols around them, like the ++ of C++, have to
// be there too.
type phrase struct {
	words          []string
	gaps           []string // what the phrase has between its words
	prefix, suffix string
}

// parsePhrase returns false if text has no letters or digits.
func parsePhrase(text string) (phrase, bool) {
	text = strings.Trim(strings.TrimSpace(text), ".,;:!?\"“”")
	tokens := tokenize(text)
	if len(tokens) == 0 {
		return phrase{}, false
	}
	last := len(tokens) - 1
	p := phrase{prefix: text[:tokens[0].start], suffix: text[tokens[last].end:]}
	for i, t := range tokens {
		p.words = append(p.words, t.word)
		if i > 0 {
			p.gaps = append(p.gaps, text[tokens[i-1].end:t.start])
		}
	}
	return p, true
}

// match reports whether the phrase starts at tokens[i], and which part of the
// text it covers.
func (p phrase) match(text string, tokens []token, i int) (start, end int, ok bool) {
	if i+len(p.words) > len(tokens) {
		return 0, 0, false
	}
	for j, w := range p.words {
		if tokens[i+j].word != w {
			return 0, 0, false
		}
		if j > 0 && !gapMatches(text[tokens[i+j-1].end:tokens[i+j].start], p.gaps[j-1]) {
			return 0, 0, false
		}
	}
	start, end = tokens[i].start, tokens[i+len(p.words)-1].end
	if !strings.HasSuffix(text[:start], p.prefix) || !strings.HasPrefix(text[end:], p.suffix) {
		return 0, 0, false
	}
	start, end = start-len(p.prefix), end+len(p.suffix)
	if isContraction(text[end:]) {
		return 0, 0, false
	}
	return start, end, true
}

// gapMatches allows the spacing and commas that transcription and cleanup
// put between words, or exactly what the phrase has.
func gapMatches(gap, want string) bool {
	return gap == want || strings.Trim(gap, " \t\r\n,-") == ""
}

// isContraction reports whether rest continues a word like the 't of "can't".
// A possessive 's is fine: "Voocl's" contains the word Voocl.
func isContraction(rest string) bool {
	r, n := utf8.DecodeRuneInString(rest)
	if r != '\'' && r != '’' {
		return false
	}
	rest = rest[n:]
	next, n := utf8.DecodeRuneInString(rest)
	if !unicode.IsLetter(next) {
		return false
	}
	after, _ := utf8.DecodeRuneInString(rest[n:])
	return next != 's' && next != 'S' || unicode.IsLetter(after)
}
