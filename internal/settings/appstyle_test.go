package settings

import "testing"

func TestStyleFor(t *testing.T) {
	s := Default()
	s.AppStyles = []AppStyle{{App: "slack.exe", Name: "Slack", Style: StyleRaw}}
	for app, want := range map[string]Style{"slack.exe": StyleRaw, "Slack.exe": StyleRaw, "code.exe": StyleClean, "": StyleClean} {
		if got := s.StyleFor(app); got != want {
			t.Errorf("StyleFor(%q) = %s, want %s", app, got, want)
		}
	}
}
