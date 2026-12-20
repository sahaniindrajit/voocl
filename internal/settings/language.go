package settings

// Language is a language Voocl can translate into.
type Language struct {
	// Code is its ISO 639-1 code, such as "es".
	Code string `json:"code"`
	// Name is its English name.
	Name string `json:"name"`
}

// Languages returns the languages for TranslateTo, sorted by name. The speaker
// uses English, so it isn't one of them.
func Languages() []Language {
	return []Language{
		{"ar", "Arabic"}, {"bn", "Bengali"}, {"zh", "Chinese (Simplified)"}, {"cs", "Czech"}, {"da", "Danish"},
		{"nl", "Dutch"}, {"fi", "Finnish"}, {"fr", "French"}, {"de", "German"}, {"el", "Greek"}, {"he", "Hebrew"},
		{"hi", "Hindi"}, {"id", "Indonesian"}, {"it", "Italian"}, {"ja", "Japanese"}, {"ko", "Korean"},
		{"nb", "Norwegian"}, {"pl", "Polish"}, {"pt", "Portuguese"}, {"ro", "Romanian"}, {"ru", "Russian"},
		{"es", "Spanish"}, {"sv", "Swedish"}, {"tr", "Turkish"}, {"uk", "Ukrainian"}, {"vi", "Vietnamese"},
	}
}

// LanguageName returns the English name for a code, or "" if it's unknown.
func LanguageName(code string) string {
	for _, l := range Languages() {
		if l.Code == code {
			return l.Name
		}
	}
	return ""
}
