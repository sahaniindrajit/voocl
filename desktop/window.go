package desktop

import (
	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// Colors of the window frame, matching the page (docs/DESIGN.md). The format
// is 0x00BBGGRR.
const (
	paperLight uint32 = 0x00F0F5F2
	inkLight   uint32 = 0x001E2620
	paperDark  uint32 = 0x00191D1A
	inkDark    uint32 = 0x00E2E8E4
)

// openWindow opens the main window, or brings it to the front.
func (d *desktop) openWindow() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.window != nil {
		if d.window.IsMinimised() {
			d.window.UnMinimise()
		}
		d.window.Show().Focus()
		return
	}
	frame := func(paper, ink uint32) *application.WindowTheme {
		return &application.WindowTheme{TitleBarColour: &paper, TitleTextColour: &ink}
	}
	light, dark := frame(paperLight, inkLight), frame(paperDark, inkDark)
	background := application.NewRGB(0xF2, 0xF5, 0xF0)
	if d.app.Env.IsDarkMode() {
		background = application.NewRGB(0x1A, 0x1D, 0x19)
	}
	d.window = d.app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:  "main",
		Title: appName,
		Width: 920, Height: 660,
		MinWidth: 680, MinHeight: 480,
		URL: "/",
		// Shown until the page is loaded.
		BackgroundColour:           background,
		DefaultContextMenuDisabled: true,
		Windows: application.WindowsWindow{
			Theme: application.SystemDefault,
			CustomTheme: application.ThemeSettings{
				LightModeActive: light, LightModeInactive: light, DarkModeActive: dark, DarkModeInactive: dark,
			},
		},
	})
	d.window.OnWindowEvent(events.Common.WindowClosing, func(*application.WindowEvent) {
		d.mu.Lock()
		d.window = nil
		d.mu.Unlock()
		d.engine.StopMicrophoneTest()
	})
}
