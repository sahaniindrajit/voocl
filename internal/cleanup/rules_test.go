package cleanup

import (
	"testing"

	"github.com/sahaniindrajit/voocl/internal/settings"
)

func TestCleanWithRules(t *testing.T) {
	tests := []struct {
		name, in, want string
	}{
		{"maintainer's first example", "Uh hey I j I'm just trying to test my application to see how it's working.", "Hey I'm just trying to test my application to see how it's working."},
		{"maintainer's second example", "Sorry, I'm just just doing the my new app.", "Sorry, I'm just doing the my new app."},
		{"the Style page's sample", "Um, tell Sam I’ll be there at six, no, seven.", "Tell Sam I’ll be there at seven."},
		{"the first sentence to try in Local mode", "Um, can we move the call to Tuesday, no wait, Thursday?", "Can we move the call to Thursday?"},
		{"the second sentence to try in Local mode", "Remind me to send the uh the report before breakfast, scratch that, before lunch.", "Remind me to send the report before lunch."},
		{"fillers with commas", "So, um, I think, uh, we should go.", "So, I think, we should go."},
		{"filler at the start", "Um, hello there.", "Hello there."},
		{"drawn out fillers", "Umm well aah ahh hmm mm erm er uhm ok", "Well ok"},
		{"filler ending a sentence", "I think, uh. Then we go.", "I think. Then we go."},
		{"filler at the end", "I was going to, um", "I was going to"},
		{"only fillers", "um uh", ""},
		{"fillers inside words stay", "Umbrella, human, erase, aha, ahead, hum.", "Umbrella, human, erase, aha, ahead, hum."},
		{"ER is a word", "She works in the ER.", "She works in the ER."},
		{"millimeters stay", "It's 5 mm wide.", "It's 5 mm wide."},
		{"ambiguous words stay", "So like, you know, it's fine.", "So like, you know, it's fine."},
		{"repeated word", "the the cat", "The cat"},
		{"repeated word in a different case", "The the cat.", "The cat."},
		{"repeated three times", "I was just just just saying", "I was just saying"},
		{"repeat with a comma", "I, I think so.", "I think so."},
		{"repeat across a sentence end stays", "Go home. Home is nice.", "Go home. Home is nice."},
		{"repeat around a filler", "the um the cat", "The cat"},
		{"words meant twice stay", "He had had enough, I know that that is so so.", "He had had enough, I know that that is so so."},
		{"numbers twice stay", "It was 10 10 minutes ago.", "It was 10 10 minutes ago."},
		{"false start before the same letter", "I w we went t to town", "I we went to town"},
		{"word said again as a contraction", "it it's fine, we we're here", "It's fine, we're here"},
		{"single letters that mean something stay", "Plan b is better than x and y, a or I.", "Plan b is better than x and y, a or I."},
		{"capital after a sentence", "hello. how are you? fine! ok", "Hello. How are you? Fine! Ok"},
		{"capitals of their own stay", "iPhone and eBay are brands.", "iPhone and eBay are brands."},
		{"the word I", "yes i think i'm right", "Yes I think I'm right"},
		{"space before punctuation", "Hello , world . How are you ?", "Hello, world. How are you?"},
		{"extra spaces", "  hello    world  ", "Hello world"},
		{"lines stay", "first line\num second line", "First line\nSecond line"},
		{"quotes", `He said "um hello" twice.`, `He said "um hello" twice.`},
		{"empty", "", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := CleanWithRules(tt.in); got != tt.want {
				t.Errorf("CleanWithRules(%q) = %q, want %q", tt.in, got, tt.want)
			}
		})
	}
}

func TestRulesClean(t *testing.T) {
	for _, style := range []settings.Style{settings.StyleClean, settings.StyleFormal} {
		got, err := Rules{}.Clean(t.Context(), "um hello hello there", Options{Style: style})
		if err != nil || got != (Result{Text: "Hello there"}) {
			t.Errorf("Clean(%s) = %+v, %v", style, got, err)
		}
	}
}
