package engine

import (
	"context"
	"errors"
	"io/fs"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/appicon"
)

// AppIcon is the icon of the app with this name.
type AppIcon struct {
	Name string
	Icon appicon.Icon
}

// OpenApp is an app with a window. Its Icon has no Data if it has none.
type OpenApp struct {
	activeapp.App
	Icon appicon.Icon
}

// OpenApps returns the apps with a window, to choose a style for.
func (e *Engine) OpenApps() []OpenApp {
	var apps []OpenApp
	for _, a := range e.parts.openApps() {
		e.saveIcon(a)
		icon, _ := e.icons.Load(a.Name)
		apps = append(apps, OpenApp{a, icon})
	}
	return apps
}

// AppIcons returns the icons of the apps in the history and of the ones with a
// style of their own, as far as they're known.
func (e *Engine) AppIcons(ctx context.Context) ([]AppIcon, error) {
	names, err := e.appNames(ctx)
	if err != nil {
		return nil, err
	}
	var icons []AppIcon
	for _, n := range names {
		if icon, ok := e.icons.Load(n); ok {
			icons = append(icons, AppIcon{n, icon})
		}
	}
	return icons, nil
}

// appNames returns the names of the apps that the window shows. A name can be
// in it twice.
func (e *Engine) appNames(ctx context.Context) ([]string, error) {
	var names []string
	for _, a := range e.Settings().AppStyles {
		names = append(names, a.Name)
	}
	apps, err := e.history.WordsByApp(ctx)
	for _, a := range apps {
		names = append(names, a.App)
	}
	return names, err
}

// saveIcon keeps a copy of an app's icon, because the app may be closed when
// the window shows it.
func (e *Engine) saveIcon(app activeapp.App) {
	if app.Name == "" {
		return
	}
	err := e.icons.Save(app.Name, func() ([]byte, error) { return e.parts.iconOf(app) })
	if err != nil && !errors.Is(err, appicon.ErrNone) {
		// The path says which app it is, which has no place in the log.
		if p := (*fs.PathError)(nil); errors.As(err, &p) {
			err = p.Err
		}
		e.log.Warn("read app icon", "error", err)
	}
}

// removeOldIcons removes the icons of apps that the window no longer shows.
func (e *Engine) removeOldIcons(ctx context.Context) {
	names, err := e.appNames(ctx)
	if err == nil {
		err = e.icons.Keep(names)
	}
	if err != nil && ctx.Err() == nil {
		e.log.Warn("remove old app icons", "error", err)
	}
}
