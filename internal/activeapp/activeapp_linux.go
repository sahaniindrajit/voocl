package activeapp

import (
	"bufio"
	"cmp"
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jezek/xgb/xproto"

	"github.com/sahaniindrajit/voocl/internal/appicon"
	"github.com/sahaniindrajit/voocl/internal/portal"
	"github.com/sahaniindrajit/voocl/internal/x11"
)

// Current returns the app the user is working in. ok is false if there's none,
// or if the desktop keeps it secret, as Wayland does.
func Current() (app App, ok bool) {
	if portal.Needed() {
		return App{}, false
	}
	conn, err := x11.Connect(context.Background())
	if err != nil {
		return App{}, false
	}
	defer conn.Close()
	w, ok := conn.ActiveWindow()
	if !ok {
		return App{}, false
	}
	return appOf(conn, w)
}

// Open returns the apps with a window, the topmost one first. Wayland keeps
// them secret.
func Open() []App {
	if portal.Needed() {
		return nil
	}
	conn, err := x11.Connect(context.Background())
	if err != nil {
		return nil
	}
	defer conn.Close()
	var apps []App
	for _, w := range conn.AppWindows() {
		app, ok := appOf(conn, w)
		if ok && !slices.ContainsFunc(apps, func(a App) bool { return a.ID == app.ID }) {
			apps = append(apps, app)
		}
	}
	return apps
}

func appOf(conn *x11.Conn, w xproto.Window) (App, bool) {
	class := conn.Class(w)
	if class == "" {
		return App{}, false
	}
	name, icon := describe(class, dataDirs())
	return App{ID: strings.ToLower(class), Name: name, IconAt: icon}, true
}

// Icon returns an app's icon as a PNG or SVG file.
func Icon(app App) ([]byte, error) { return appicon.FromTheme(app.IconAt, dataDirs()) }

// dataDirs returns the folders with installed programs, the user's own first.
func dataDirs() []string {
	home := os.Getenv("XDG_DATA_HOME")
	if dir, err := os.UserHomeDir(); home == "" && err == nil {
		home = filepath.Join(dir, ".local", "share")
	}
	return append([]string{home}, filepath.SplitList(cmp.Or(os.Getenv("XDG_DATA_DIRS"), "/usr/local/share:/usr/share"))...)
}

// describe returns a program's name for the user and its icon's name: from its
// desktop entry if that is named like its windows, as it should be.
func describe(class string, dirs []string) (name, icon string) {
	for _, dir := range dirs {
		for _, file := range []string{class, strings.ToLower(class)} {
			if name, icon := readEntry(filepath.Join(dir, "applications", filepath.Base(file)+".desktop")); name != "" {
				return name, icon
			}
		}
	}
	first, size := utf8.DecodeRuneInString(class)
	return string(unicode.ToUpper(first)) + class[size:], strings.ToLower(class)
}

// readEntry returns the name and the icon in a desktop entry, or "".
func readEntry(path string) (name, icon string) {
	file, err := os.Open(path) //nolint:gosec // only the name and icon of a program are read from it
	if err != nil {
		return "", ""
	}
	defer func() { _ = file.Close() }() // nothing was written
	lines := bufio.NewScanner(file)
	main := false // in the main section; others are about its menu
	for lines.Scan() {
		line := strings.TrimSpace(lines.Text())
		if strings.HasPrefix(line, "[") {
			main = line == "[Desktop Entry]"
		}
		key, value, ok := strings.Cut(line, "=")
		if !ok || !main {
			continue
		}
		switch strings.TrimSpace(key) {
		case "Name":
			name = strings.TrimSpace(value)
		case "Icon":
			icon = strings.TrimSpace(value)
		}
	}
	return name, icon
}
