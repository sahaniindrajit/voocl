package cleanup

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

// filler matches sounds that carry no meaning, also drawn out: um, umm, uh,
// uhm, er, erm, ah, aah, hmm, mm. Ambiguous words like "like" and "so" stay.
var filler = regexp.MustCompile(`^(?i:u+h+m*|u+m+|e+r+m*|a+h+|h+m+|m{2,})$`)

// isFiller reports whether w is a filler. Abbreviations in capitals ("ER")
// and units after a number ("5 mm") aren't.
func isFiller(w, previous word) bool {
	if !filler.MatchString(w.core) || w.lead != "" {
		return false
	}
	if utf8.RuneCountInString(w.core) > 1 && strings.ToUpper(w.core) == w.core && strings.ToLower(w.core) != w.core {
		return false
	}
	return !strings.HasPrefix(strings.ToLower(w.core), "m") || !isNumber(previous.core)
}

func isNumber(s string) bool {
	return s != "" && strings.IndexFunc(s, func(r rune) bool { return !unicode.IsDigit(r) }) < 0
}

// dropFillers removes fillers. A filler that ends a sentence passes its full
// stop on to the word before it; its commas go with it.
func dropFillers(words []word) []word {
	var out []word
	for _, w := range words {
		var previous word
		if len(out) > 0 {
			previous = out[len(out)-1]
		}
		if !isFiller(w, previous) {
			out = append(out, w)
			continue
		}
		end := strings.Trim(w.trail, ",;: ")
		if n := len(out); n > 0 && end != "" && endsSentence(end) && !endsSentence(out[n-1].trail) {
			out[n-1].trail = strings.TrimRight(out[n-1].trail, ",;:") + end
		}
	}
	if n := len(out); n > 0 {
		out[n-1].trail = strings.TrimRight(out[n-1].trail, ",;:")
	}
	return out
}

// dropFalseStarts removes the start of a word the speaker broke off and said
// again: a stray lowercase letter before a word that starts the same way or
// with a capital ("w we", "j I'm"), and a word said again as a contraction
// ("I I'm", "it it's").
func dropFalseStarts(words []word) []word {
	var out []word
	for _, w := range words {
		out = append(out, w)
		// Dropping one can uncover another: "I j I'm".
		for n := len(out); n > 1 && isBrokenOff(out[n-2], out[n-1]); n = len(out) {
			out[n-1].lead = out[n-2].lead + out[n-1].lead
			out = append(out[:n-2], out[n-1])
		}
	}
	return out
}

func isBrokenOff(w, next word) bool {
	if w.core == "" || next.core == "" || next.lead != "" || (w.trail != "" && w.trail != ",") {
		return false
	}
	if strings.HasPrefix(strings.ToLower(next.core), strings.ToLower(w.core)+"'") ||
		strings.HasPrefix(strings.ToLower(next.core), strings.ToLower(w.core)+"’") {
		return true
	}
	r, size := utf8.DecodeRuneInString(w.core)
	if size != len(w.core) || !unicode.IsLower(r) || r == 'a' || r == 'i' || w.trail != "" {
		return false
	}
	first, _ := utf8.DecodeRuneInString(next.core)
	return unicode.IsUpper(first) || unicode.ToLower(first) == r
}

// meantTwice are words that are often said twice on purpose.
var meantTwice = map[string]bool{
	"had": true, "that": true, "bye": true, "very": true, "really": true, "so": true, "no": true, "yes": true,
}

// dropRepeats removes a word said twice in a row by accident ("the the",
// "just, just"). Numbers and words often meant twice ("had had") stay.
func dropRepeats(words []word) []word {
	var out []word
	for _, w := range words {
		n := len(out)
		if n > 0 && isRepeat(out[n-1], w) {
			out[n-1].trail = w.trail
			continue
		}
		out = append(out, w)
	}
	return out
}

func isRepeat(previous, w word) bool {
	lower := strings.ToLower(w.core)
	if lower == "" || lower != strings.ToLower(previous.core) || w.lead != "" || meantTwice[lower] {
		return false
	}
	if previous.trail != "" && previous.trail != "," {
		return false
	}
	return strings.IndexFunc(lower, unicode.IsDigit) < 0
}

// unfinished are words a sentence doesn't stop at, so a phrase that ends with
// one was broken off.
var unfinished = wordSet("the a an to of and or for with in on at from by my your our his her their i i'm we we're is are was it's that's")

// dropRepeatedPhrases removes two to four words said again right away: "send
// the, send the report". With a comma in between, the first ones need to be
// broken off, because "I know, I know" is said on purpose.
func dropRepeatedPhrases(words []word) []word {
	for i := 0; i < len(words); i++ {
		for n := 4; n > 1; n-- {
			if isRepeatedPhrase(words[i:], n) {
				words = append(words[:i:i], words[i+n:]...)
				i-- // it may have been said three times
				break
			}
		}
	}
	return words
}

func isRepeatedPhrase(words []word, n int) bool {
	if len(words) < 2*n || sameWords(words[:n], words[n:]) < n {
		return false
	}
	for i, w := range words[:n] {
		if (i > 0 && w.lead != "") || (i < n-1 && w.trail != "") || strings.IndexFunc(w.core, unicode.IsDigit) >= 0 {
			return false
		}
	}
	last := words[n-1]
	return words[n].lead == "" && (last.trail == "" || last.trail == "," && unfinished[last.lower()]) && !allMeantTwice(words[:n])
}

func allMeantTwice(words []word) bool {
	for _, w := range words {
		if !meantTwice[w.lower()] {
			return false
		}
	}
	return true
}
