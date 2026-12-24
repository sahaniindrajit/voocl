package activeapp

import (
	"bytes"
	"errors"
	"image/png"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/appicon"
	"github.com/sahaniindrajit/voocl/internal/macos"
)

func TestAppOf(t *testing.T) {
	tests := []struct {
		in   macos.App
		want App
		ok   bool
	}{
		{
			macos.App{BundleID: "com.tinyspeck.slackmacgap", Name: "Slack", Path: "/Applications/Slack.app"},
			App{ID: "com.tinyspeck.slackmacgap", Name: "Slack", IconAt: "/Applications/Slack.app"}, true,
		},
		{macos.App{BundleID: "com.Apple.TextEdit"}, App{ID: "com.apple.textedit", Name: "com.Apple.TextEdit"}, true},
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

func TestIcon(t *testing.T) {
	data, err := Icon(App{IconAt: "/System/Library/CoreServices/Finder.app"})
	if err != nil {
		t.Fatal(err)
	}
	if c, err := png.DecodeConfig(bytes.NewReader(data)); err != nil || c.Width < 32 || c.Width > appicon.Size {
		t.Errorf("Finder's icon is %d pixels wide, %v", c.Width, err)
	}
	for _, path := range []string{"", "/Applications/Missing.app"} {
		if _, err := Icon(App{IconAt: path}); !errors.Is(err, appicon.ErrNone) {
			t.Errorf("Icon(%q) = %v, want ErrNone", path, err)
		}
	}
}
