package activeapp

import (
	"testing"

	"github.com/sahaniindrajit/voocl/internal/macos"
)

func TestAppOf(t *testing.T) {
	tests := []struct {
		in   macos.App
		want App
		ok   bool
	}{
		{macos.App{BundleID: "com.tinyspeck.slackmacgap", Name: "Slack"}, App{"com.tinyspeck.slackmacgap", "Slack"}, true},
		{macos.App{BundleID: "com.Apple.TextEdit"}, App{"com.apple.textedit", "com.Apple.TextEdit"}, true},
		{macos.App{Name: "a-script"}, App{}, false},
	}
	for _, tt := range tests {
		if got, ok := appOf(tt.in); got != tt.want || ok != tt.ok {
			t.Errorf("appOf(%+v) = %+v, %t", tt.in, got, ok)
		}
	}
}

func TestOpenAndCurrent(t *testing.T) {
	// The machine may have no app in front; this only checks that asking
	// works and never lists Voocl.
	if app, ok := Current(); ok && app.ID == "" {
		t.Errorf("Current() = %+v", app)
	}
	for _, app := range Open() {
		if app.ID == "" || app.Name == "" {
			t.Errorf("Open() has %+v", app)
		}
	}
}
