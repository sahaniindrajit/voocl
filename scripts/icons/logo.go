package main

import (
	"fmt"
	"strings"
)

// The logo as the designer drew it: a quotation mark and a slanted text
// cursor that together make a V, for what you said and where you type. These
// are the designer's SVG files, unchanged. The icons are rendered from them,
// and docs/DESIGN.md says which is used where.
const (
	// appIcon is the icon at 32 pixels and larger.
	appIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="58.9" fill="#0E5A46"/><g transform="translate(39.138 36.706) scale(1.8708)"><path transform="matrix(-1 0 0 1 96 0)" d="M54.5 29A16.5 16.5 0 1 1 87.5 29C87.5 44 78.5 59.5 59.4 83.2A4.8 4.8 0 0 1 51.1 78.6C57.6 67.5 63.4 57 65 45.4A16.5 16.5 0 0 1 54.5 29Z" fill="#FFFFFF"/><path d="M80 19.5L58.5 78" fill="none" stroke="#86E3B4" stroke-width="13" stroke-linecap="round"/></g></svg>`

	// smallIcon is the icon at 24 pixels and smaller, with thicker shapes.
	smallIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="58.9" fill="#0E5A46"/><g transform="translate(28.33 24.647) scale(2.105)"><path transform="matrix(-1 0 0 1 96 0)" d="M56 28A17 17 0 1 1 90 28C90 46 82 62 65.5 84.5A6.2 6.2 0 0 1 54.4 79.4C60.6 68 65.6 57 66 44.6A17 17 0 0 1 56 28Z" fill="#FFFFFF"/><path d="M81 19.5L62 77.5" fill="none" stroke="#86E3B4" stroke-width="15.5" stroke-linecap="round"/></g></svg>`

	// trayIcon is the icon for the notification area: no tile, one color, in
	// the color for a light taskbar.
	trayIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><g transform="translate(-9.779 -14.871) scale(2.9098)"><path transform="matrix(-1 0 0 1 96 0)" d="M56 28A17 17 0 1 1 90 28C90 46 82 62 65.5 84.5A6.2 6.2 0 0 1 54.4 79.4C60.6 68 65.6 57 66 44.6A17 17 0 0 1 56 28Z" fill="#1E1F24"/><path d="M81 19.5L62 77.5" fill="none" stroke="#1E1F24" stroke-width="15.5" stroke-linecap="round"/></g></svg>`

	// recordingDot is added to the tray icon while Voocl listens.
	recordingDot = `<circle cx="230" cy="224" r="25" fill="#D92D20"/>`
)

// The logo's colors.
const (
	tileGreen   = "#0E5A46"
	cursorGreen = "#86E3B4"
	trayInk     = "#1E1F24" // for a light taskbar
	trayPaper   = "#F3F4F6" // for a dark taskbar
	recordRed   = "#D92D20" // only while recording
	white       = "#FFFFFF"
)

// replace returns s with every old changed to new, and fails if s has no old,
// so a changed design can't silently keep a color.
func replace(s, old, new string) (string, error) {
	if !strings.Contains(s, old) {
		return "", fmt.Errorf("replace %s: not in the image", old)
	}
	return strings.ReplaceAll(s, old, new), nil
}

// trayIn returns the tray icon in another color.
func trayIn(color string) (string, error) { return replace(trayIcon, trayInk, color) }

// trayRecording returns the tray icon while Voocl listens: red shapes and a
// red dot.
func trayRecording() (string, error) {
	s, err := trayIn(recordRed)
	if err != nil {
		return "", err
	}
	return replace(s, "</svg>", recordingDot+"</svg>")
}

// tileRecording returns the small icon while Voocl listens: a red tile with
// both shapes white.
func tileRecording() (string, error) {
	s, err := replace(smallIcon, tileGreen, recordRed)
	if err != nil {
		return "", err
	}
	return replace(s, cursorGreen, white)
}
