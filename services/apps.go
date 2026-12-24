package services

import (
	"context"
	"encoding/base64"

	"github.com/sahaniindrajit/voocl/internal/appicon"
)

// Apps is about the other apps on this computer.
type Apps struct{ Base }

// Picture is an app's own icon.
type Picture struct {
	// Src is the image as a data: URL. Empty if there's none.
	Src string `json:"src"`
	// Tone says if it's nearly all black or white.
	Tone appicon.Tone `json:"tone"`
}

func pictureOf(i appicon.Icon) Picture {
	if len(i.Data) == 0 {
		return Picture{}
	}
	return Picture{Src: "data:" + i.Type() + ";base64," + base64.StdEncoding.EncodeToString(i.Data), Tone: i.Tone}
}

// AppIcon is the icon of the app with this name.
type AppIcon struct {
	Name    string  `json:"name"`
	Picture Picture `json:"picture"`
}

// Icons lists the icons of the apps in the history and of the ones with a style
// of their own. Apps without one are left out.
func (a *Apps) Icons(ctx context.Context) ([]AppIcon, error) {
	icons, err := a.engine.AppIcons(ctx)
	list := make([]AppIcon, 0, len(icons))
	for _, i := range icons {
		list = append(list, AppIcon{i.Name, pictureOf(i.Icon)})
	}
	return list, a.message(err)
}

// OpenApp is a running app to choose a style for.
type OpenApp struct {
	// App is the program, such as "slack.exe".
	App     string  `json:"app"`
	Name    string  `json:"name"`
	Picture Picture `json:"picture"`
}

// Open lists the apps with a window, the one used last first.
func (a *Apps) Open() []OpenApp {
	apps := []OpenApp{}
	for _, o := range a.engine.OpenApps() {
		apps = append(apps, OpenApp{o.ID, o.Name, pictureOf(o.Icon)})
	}
	return apps
}
