package session

import "regexp"

// spokenEnter matches "press enter" at the end of a transcript, with the
// punctuation around it that belongs to the command.
var spokenEnter = regexp.MustCompile(`(?i)[\s,;:–—-]*\bpress enter[\s.,!?]*$`)

// cutEnter removes a spoken "press enter" from the end of text.
func cutEnter(text string) (rest string, found bool) {
	loc := spokenEnter.FindStringIndex(text)
	if loc == nil {
		return text, false
	}
	return text[:loc[0]], true
}
