package textrules

import "testing"

func TestApplyDictionary(t *testing.T) {
	words := []Word{
		{Word: "Supabase", SoundsLike: "super base"},
		{Word: "Super Base Camp", SoundsLike: "super base camp"},
		{Word: "npm"},
		{Word: "Node.js", SoundsLike: "node js"},
		{Word: "C++", SoundsLike: "see plus plus"},
		{Word: "Jürgen", SoundsLike: "your gen"},
		{Word: "can"},
	}
	tests := []struct{ name, in, want string }{
		{"sounds like", "I use super base a lot", "I use Supabase a lot"},
		{"any case and punctuation", "Super-base, or Super Base.", "Supabase, or Supabase."},
		{"longer entry first", "at super base camp now", "at Super Base Camp now"},
		{"fixes capitalization", "SUPABASE and Npm install", "Supabase and npm install"},
		{"whole words only", "npms and supabases", "npms and supabases"},
		{"possessive", "supabase's docs", "Supabase's docs"},
		{"symbols inside", "node.js and Node JS", "Node.js and Node.js"},
		{"symbols at the end", "c++ isn't c, see plus plus", "C++ isn't c, C++"},
		{"not inside a contraction", "I can't, but you can.", "I can't, but you can."},
		{"not across sentences", "It's super. Base it on that.", "It's super. Base it on that."},
		{"unicode", "ask your gen or JÜRGEN", "ask Jürgen or Jürgen"},
		{"nothing to do", "plain text\nwith lines", "plain text\nwith lines"},
		{"empty", "", ""},
	}
	r := Compile(words, nil)
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := r.Apply(tt.in); got != tt.want {
				t.Errorf("Apply(%q) = %q, want %q", tt.in, got, tt.want)
			}
		})
	}
}

func TestApplySnippets(t *testing.T) {
	snippets := []Snippet{
		{Trigger: "my email", Replacement: "me@example.com"},
		{Trigger: "my email signature", Replacement: "Best,\nAlex"},
		{Trigger: "Standup.", Replacement: "Yesterday:\nToday:\nBlockers:"},
		{Trigger: "loop", Replacement: "loop loop"},
		{Trigger: "Voocl link", Replacement: "https://example.com/voocl"},
	}
	tests := []struct{ name, in, want string }{
		{"inside a sentence", "Write to my email, please.", "Write to me@example.com, please."},
		{"whole dictation drops punctuation", "My email.", "me@example.com"},
		{"whole dictation in quotes", "“My email signature!”", "Best,\nAlex"},
		{"longer trigger first", "Add my email signature here", "Add Best,\nAlex here"},
		{"trigger saved with punctuation", "standup", "Yesterday:\nToday:\nBlockers:"},
		{"comma added by cleanup", "Use my, email", "Use me@example.com"},
		{"result isn't expanded again", "a loop b", "a loop loop b"},
		{"twice", "my email and my email", "me@example.com and me@example.com"},
		{"after a dictionary fix", "send the vocal link", "send the https://example.com/voocl"},
	}
	r := Compile([]Word{{Word: "Voocl", SoundsLike: "vocal"}}, snippets)
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := r.Apply(tt.in); got != tt.want {
				t.Errorf("Apply(%q) = %q, want %q", tt.in, got, tt.want)
			}
		})
	}
}

func TestCompileSkipsEntriesWithoutWords(t *testing.T) {
	r := Compile([]Word{{Word: "!!!"}, {Word: ""}}, []Snippet{{Trigger: "...", Replacement: "x"}})
	if got := r.Apply("wow !!! ..."); got != "wow !!! ..." {
		t.Errorf("Apply() = %q, want it unchanged", got)
	}
}

func FuzzApply(f *testing.F) {
	f.Add("super base", "Supabase", "I use super base's, it’s c++")
	f.Add("++", "a", "\xff'")
	f.Fuzz(func(_ *testing.T, trigger, replacement, text string) {
		// Must not panic, whatever the rules and text are.
		Compile([]Word{{Word: replacement, SoundsLike: trigger}}, []Snippet{{Trigger: trigger, Replacement: replacement}}).Apply(text)
	})
}
