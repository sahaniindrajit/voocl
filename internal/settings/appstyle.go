package settings

import "strings"

// AppStyle is the style for one app.
type AppStyle struct {
	// App is the program, such as "slack.exe".
	App string `json:"app"`
	// Name is its name for the user, such as "Slack".
	Name  string `json:"name"`
	Style Style  `json:"style"`
}

func (a AppStyle) valid() bool { return a.App != "" && a.Style.valid() }

// StyleFor returns the style for an app: its own, or the general one.
func (s Settings) StyleFor(app string) Style {
	for _, a := range s.AppStyles {
		if strings.EqualFold(a.App, app) {
			return a.Style
		}
	}
	return s.Style
}

func (s Style) valid() bool { return s == StyleRaw || s == StyleClean || s == StyleFormal }
