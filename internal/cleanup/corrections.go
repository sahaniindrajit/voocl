package cleanup

import (
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// takeBack is how sure a phrase is to take back what was said before it.
type takeBack int

const (
	// notTakeBack is any other text.
	notTakeBack takeBack = iota
	// maybeTakeBack is a word like "no" or "actually", which is mostly meant
	// literally.
	maybeTakeBack
	// restart is "sorry" or "I mean". It's a correction if the speaker says a
	// part of the sentence again.
	restart
	// correction is a phrase like "no wait". What follows replaces something.
	correction
	// erase is a command like "scratch that". It works without a replacement
	// too, and then removes the sentence before it.
	erase
)

// A phrase that starts with one of these can take something back.
var (
	hesitations = map[string]bool{
		"no": true, "nope": true, "sorry": true, "wait": true, "oops": true, "whoops": true, "actually": true,
		"correction": true,
	}
	restarts = map[string]bool{"sorry": true, "oops": true, "whoops": true, "correction": true, "mean": true}
	// openers can come before a hesitation or a command, but mean nothing alone.
	openers = map[string]bool{"oh": true, "ok": true, "okay": true, "well": true, "but": true}
	// eraseVerbs come before "that". People also say them literally, so they
	// need a hesitation, unlike "scratch that".
	eraseVerbs = map[string]bool{
		"delete": true, "remove": true, "erase": true, "cancel": true, "forget": true, "ignore": true, "undo": true,
	}
	mistakes = [][]string{
		{"that's", "a", "mistake"}, {"that", "was", "a", "mistake"}, {"that's", "wrong"}, {"that", "was", "wrong"},
		{"that's", "not", "right"}, {"i", "made", "a", "mistake"}, {"my", "mistake"}, {"i", "misspoke"},
	}
	// beforeLiteral are words before "scratch that" that make it literal.
	beforeLiteral = wordSet("to i you we they he she can can't could should don't didn't please and just not will won't would must never might")
	// linking are the words a replacement often starts with, said again:
	// "on Monday, no wait, on Tuesday".
	linking = wordSet("at on in to for from with by of the a an before after until till since around about my your our his her their")
	// subjects start most sentences, so saying one again means little.
	subjects = wordSet("i i'm i'll i've it it's he he's she she's they they're we we're we'll you you're that that's this there there's")
)

func wordSet(s string) map[string]bool {
	set := map[string]bool{}
	for w := range strings.FieldsSeq(s) {
		set[w] = true
	}
	return set
}

// applyCorrections does what the speaker says when they take something back:
// "at three, no wait, four" and "scratch that". Without a language model, only
// clear cases are changed. In others the words stay, so nothing gets lost.
func applyCorrections(words []word) []word {
	for i := 0; i < len(words); {
		kind, length := takeBackAt(words, i)
		if kind == notTakeBack {
			i++
			continue
		}
		fixed, next, ok := correct(words, i, i+length, kind)
		if !ok {
			i += length
			continue
		}
		words, i = fixed, next
	}
	return words
}

// takeBackAt recognizes a phrase that takes something back and returns how
// many words it has.
func takeBackAt(words []word, at int) (kind takeBack, length int) {
	pauseBefore := at == 0 || words[at-1].trail != ""
	i, hesitated := at, 0
	for i < len(words) && words[i].lead == "" {
		w := words[i].lower()
		switch {
		case w == "correction" && words[i].trail == "", isNoOne(words[i:]):
			goto rest // "correction fluid", "no one came"
		case hesitations[w]:
			hesitated++
			i++
		case openers[w] && pauseBefore:
			i++
		case hasPhrase(words[i:], "i", "mean"), hasPhrase(words[i:], "hold", "on"):
			hesitated++
			i += 2
		default:
			goto rest
		}
		if endsSentence(words[i-1].trail) {
			break
		}
	}
rest:
	after := words[i:]
	switch {
	case hasPhrase(after, "scratch", "that"), hasPhrase(after, "strike", "that"):
		if !pauseBefore && hesitated == 0 && beforeLiteral[words[at-1].lower()] {
			return notTakeBack, 0
		}
		return erase, i + 2 - at
	case hesitated > 0 && len(after) > 1 && eraseVerbs[after[0].lower()] && after[1].lower() == "that" && after[0].trail == "":
		if after[1].trail != "" || len(after) == 2 {
			return erase, i + 2 - at
		}
	case hesitated > 0 && hasPhrase(after, "not"):
		// "on Monday. Sorry, not Monday. On Tuesday."
		if n := phraseEnd(after); n > 1 && n < 5 && containsWords(sentenceBefore(words, at), after[1:n]) {
			return correction, i + n - at
		}
	case hasPhrase(after, "make", "that"), hasPhrase(after, "or", "rather"):
		if !endsSentence(after[1].trail) {
			return correction, i + 2 - at
		}
	}
	if hesitated > 0 {
		for _, m := range mistakes {
			if hasPhrase(after, m...) {
				return correction, i + len(m) - at
			}
		}
	}
	switch {
	case hesitated > 1:
		return correction, i - at
	case hesitated == 1 && at > 0 && restarts[words[i-1].lower()] && pauseBefore && !endsSentence(words[i-1].trail) &&
		(words[i-1].lower() != "mean" || !endsSentence(words[at-1].trail)):
		return restart, i - at
	case hesitated == 1 && at > 0 && strings.HasSuffix(words[at-1].trail, ","):
		return maybeTakeBack, i - at
	}
	return notTakeBack, 0
}

// isNoOne reports whether words start with a "no" that belongs to a number:
// "no one", "no two are the same", "No. 5".
func isNoOne(words []word) bool {
	if len(words) < 2 || words[0].lower() != "no" {
		return false
	}
	next := words[1].lower()
	return words[0].trail == "" && (next == "one" || next == "two") ||
		words[0].trail == "." && next != "" && unicode.IsDigit(rune(next[0]))
}

// lower is the word in lowercase, with a plain apostrophe.
func (w word) lower() string { return strings.ReplaceAll(strings.ToLower(w.core), "’", "'") }

// hasPhrase reports whether words start with a phrase, said in one go.
func hasPhrase(words []word, phrase ...string) bool {
	if len(words) < len(phrase) {
		return false
	}
	for i, p := range phrase {
		if words[i].lower() != p || words[i].lead != "" || (i < len(phrase)-1 && words[i].trail != "") {
			return false
		}
	}
	return true
}

// phraseEnd returns how many words come before the next punctuation.
func phraseEnd(words []word) int {
	for i, w := range words {
		if w.trail != "" {
			return i + 1
		}
	}
	return len(words)
}

func containsWords(words, part []word) bool {
	for i := range words {
		if sameWords(words[i:], part) == len(part) {
			return true
		}
	}
	return false
}

// sameWords returns how many words a and b have in common from the start.
func sameWords(a, b []word) int {
	n := 0
	for n < len(a) && n < len(b) && a[n].core != "" && a[n].lower() == b[n].lower() {
		n++
	}
	return n
}

// sentenceBefore returns the sentence that ends or breaks off before at.
func sentenceBefore(words []word, at int) []word { return words[sentenceStart(words, at):at] }

func sentenceStart(words []word, at int) int {
	start := max(at-1, 0)
	for start > 0 && !endsSentence(words[start-1].trail) {
		start--
	}
	return start
}

// correct applies the phrase at words[at:end], which takes something back. It
// returns the words and where to go on. ok is false if it isn't clear what
// was meant.
func correct(words []word, at, end int, kind takeBack) (fixed []word, next int, ok bool) {
	before, after := words[:at], words[end:]
	start := sentenceStart(words, at)
	newSentence := at > 0 && endsSentence(words[at-1].trail)
	replace := func(from int, replacement []word) ([]word, int, bool) {
		keepQuestion(before[start:], replacement)
		return slices.Concat(before[:from], replacement), from, true
	}
	if len(after) > 0 && at > 0 {
		if kind == restart && newSentence && !isFragment(after) && !saidMostAgain(before[start:], after) {
			return nil, 0, false // "Sorry, on Monday I'm away" is an answer
		}
		if from, replacement, ok := replaceSameKind(before, after, start, words[end-1], kind); ok {
			return replace(from, replacement)
		}
		if from, same, ok := saidAgain(before, after, start, kind, words[end-1], newSentence); ok {
			replacement := slices.Clone(after)
			for i := range same {
				replacement[i].core = before[from+i].core // not the capital of a new sentence
			}
			return replace(from, replacement)
		}
	}
	if kind != erase || (words[end-1].trail == "" && len(after) > 0) {
		return nil, 0, false
	}
	if len(after) > 0 && (!sentenceStarts[after[0].lower()] || hasPhrase(after, "i", "mean")) && (!endsSentence(words[end-1].trail) || isFragment(after)) {
		// "Normal, scratch that, low levels": what comes next goes with the
		// sentence before, but it isn't clear where.
		return nil, 0, false
	}
	return slices.Concat(before[:start], after), start, true
}

// sentenceStarts are words that often start a sentence, so what's before
// "scratch that" is taken back as a whole.
var sentenceStarts = wordSet("i i'm i'll i've i'd we we're we'll you he she it it's they there this that that's let's let please thanks " +
	"thank hi hello hey dear can could will would should do does did is are what when where who why how which maybe " +
	"call write send tell ask remind make add book put use give go check open try move start stop see meet get take ok okay yes no and so but scratch strike")

// isFragment reports whether words start with a few words that aren't a whole
// sentence, such as "By Tuesday."
func isFragment(words []word) bool {
	const most = 4
	n := phraseEnd(words)
	return n <= most && (n == len(words) || endsSentence(words[n-1].trail))
}

// saidMostAgain reports whether a new sentence starts like the one before it:
// "The launch is in March. Correction, the launch is in April."
func saidMostAgain(sentence, after []word) bool { return sameWords(sentence, after) >= 3 }

// saidAgain looks for the place in the last sentence where the speaker started
// over: "the report on Friday, no wait, on Monday" starts over at "on". It
// returns how many words are the same.
func saidAgain(before, after []word, start int, kind takeBack, phrase word, newSentence bool) (from, same int, ok bool) {
	// The more is taken back, the more has to be said again. "I mean" is often
	// only a filler, so it takes back less.
	most := map[bool]int{true: 4, false: 8}
	if phrase.lower() == "mean" {
		if phrase.trail == "" && isVerbAfterTo(after) {
			return 0, 0, false // "I mean to call him"
		}
		most = map[bool]int{true: 3, false: 5}
	}
	for j := start; j < len(before); j++ {
		n := sameWords(before[j:], after)
		if n < 3 && len(before)-j > most[n == 1] && (j > start || !saidAnew(before[j:], after)) {
			continue
		}
		if n > 0 && n >= same {
			from, same = j, n
		}
	}
	first := after[0].lower()
	switch {
	case same == 0, kind == maybeTakeBack && !linking[first], kind == restart && subjects[first]:
		return 0, 0, false
	}
	if same == 1 {
		// One word in common can be a coincidence, unless about as much is
		// said again as is taken back.
		if len(before)-from > phraseEnd(after)+2 {
			return 0, 0, false
		}
		if kind != erase && newSentence && !linking[first] {
			return 0, 0, false
		}
		if leadsOn[before[len(before)-1].lower()] {
			return 0, 0, false // "for the money because, I mean, the guy knows"
		}
	}
	return from, same, true
}

// saidAnew reports whether after is the sentence said again with something
// changed: "ask Priya to review it, sorry, ask Sam to review it".
func saidAnew(sentence, after []word) bool {
	after = after[:phraseEnd(after)]
	same := 0
	for _, w := range after {
		if containsWords(sentence, []word{w}) {
			same++
		}
	}
	return 2*same >= len(after) && 2*same >= len(sentence)
}

// leadsOn are words that lead on to a new thought.
var leadsOn = wordSet("because and but so or if that when while")

// isVerbAfterTo reports whether words start with "to" and what's probably a
// verb: "to call him", but not "to the office" or "to Priya".
func isVerbAfterTo(words []word) bool {
	return len(words) > 1 && words[0].lower() == "to" && words[0].trail == "" &&
		!linking[words[1].lower()] && !isName(words[1]) && kindOf(words[1]) == otherWord
}

// replaceSameKind handles a replacement that starts with the same kind of word
// as the one it replaces: "on Tuesday, no wait, Thursday", "two coffees, make
// that three".
func replaceSameKind(before, after []word, start int, phrase word, kind takeBack) (from int, replacement []word, ok bool) {
	k := kindOf(after[0])
	if k == otherWord {
		if kind != maybeTakeBack && isName(after[0]) && !endsSentence(phrase.trail) && phraseEnd(after) == 1 &&
			len(before)-start > 1 && isName(before[len(before)-1]) && !endsSentence(before[len(before)-1].trail) {
			return len(before) - 1, slices.Clone(after), true
		}
		return 0, nil, false
	}
	const reach = 3 // words back, such as "3 pm"
	from = -1
	for i := len(before) - 1; i >= max(start, len(before)-reach); i-- {
		if kindOf(before[i]) == k {
			from = i
			break
		}
	}
	if from < 0 || (k == aNumber && isYear(before[from]) != isYear(after[0])) {
		return 0, nil, false
	}
	only := after[0].trail != "" || len(after) == 1
	if !only && k != aNumber && !goesOn[after[1].lower()] {
		return 0, nil, false // "Thursday works better" is a new thought
	}
	replacement = slices.Clone(after)
	if k != aNumber && from > start && lowercaseKinds[replacement[0].lower()] {
		replacement[0].core = replacement[0].lower()
	}
	if rest := before[from+1:]; only && len(rest) > 0 {
		// Only that word changes: "two coffees" becomes "three coffees".
		rest = slices.Clone(rest)
		rest[len(rest)-1].trail = after[0].trail
		replacement[0].trail = before[from].trail
		replacement = slices.Concat(replacement[:1], rest, replacement[1:])
	}
	return from, replacement, true
}

// wordKind groups words that stand for each other in a correction.
type wordKind int

const (
	otherWord wordKind = iota
	aDay
	aMonth
	aTimeOfDay
	aNumber
)

var (
	days        = wordSet("monday tuesday wednesday thursday friday saturday sunday today tomorrow tonight yesterday")
	months      = wordSet("january february march april may june july august september october november december")
	timesOfDay  = wordSet("morning afternoon evening night noon midnight breakfast lunch dinner")
	numberWords = wordSet("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million")
	// lowercaseKinds only have a capital at the start of a sentence.
	lowercaseKinds = wordSet("today tomorrow tonight yesterday morning afternoon evening night noon midnight breakfast lunch dinner")
	// goesOn are words that carry on a sentence after a day or time.
	goesOn = wordSet("at in on for with to from and or but if because so before after around until instead please then morning afternoon evening night")
)

func kindOf(w word) wordKind {
	switch l := w.lower(); {
	case w.core == "" || w.lead != "":
		return otherWord
	case days[l]:
		return aDay
	case months[l]:
		return aMonth
	case timesOfDay[l]:
		return aTimeOfDay
	case numberWords[l] || unicode.IsDigit(rune(l[0])):
		return aNumber
	}
	return otherWord
}

func isYear(w word) bool { return len(w.core) == 4 && isNumber(w.core) }

// isName reports whether a word inside a sentence looks like a name.
func isName(w word) bool {
	r, size := utf8.DecodeRuneInString(w.core)
	return unicode.IsUpper(r) && len(w.core) > size && w.lead == "" && !strings.ContainsAny(w.core, "'’")
}

var questionStarts = wordSet("can could will would should shall may do does did is are was were have has am what when where who why how which")

// keepQuestion ends the replacement with a question mark if the sentence it
// goes into is a question: "Can we meet on Tuesday? No wait, Thursday."
func keepQuestion(sentence, replacement []word) {
	if len(sentence) == 0 || !questionStarts[sentence[0].lower()] || sentence[len(sentence)-1].trail != "?" {
		return
	}
	for i := range replacement {
		if endsSentence(replacement[i].trail) {
			if replacement[i].trail == "." {
				replacement[i].trail = "?"
			}
			return
		}
	}
}
