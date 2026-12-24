package desktop

import (
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"

	"github.com/sahaniindrajit/voocl/internal/settings"
)

// Colors of the title bar, the same as the page's frame, so they're one
// surface (docs/DESIGN.md). The format is 0x00BBGGRR.
const (
	frameLight uint32 = 0x00E9EBEC
	frameDark  uint32 = 0x00151616
	inkLight   uint32 = 0x001E1F1F
	inkDark    uint32 = 0x00EBEDEE
)

// settleTime is how long starting and closing the window take at most.
const settleTime = 10 * time.Second

// closeTime is how long calls to a closed window may still be on their way.
const closeTime = 2 * time.Second

// openWindow opens the main window, or brings it to the front. While the app
// starts, it waits for that.
func (d *desktop) openWindow() {
	<-d.started
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.window != nil {
		if d.window.IsMinimised() {
			d.window.UnMinimise()
		}
		d.window.Show().Focus()
		return
	}
	titleBar := func(frame, ink uint32) *application.WindowTheme {
		return &application.WindowTheme{TitleBarColour: &frame, TitleTextColour: &ink}
	}
	light, dark := titleBar(frameLight, inkLight), titleBar(frameDark, inkDark)
	theme, isDark := application.SystemDefault, d.app.Env.IsDarkMode()
	switch d.engine.Settings().Theme {
	case settings.ThemeLight:
		theme, isDark = application.Light, false
	case settings.ThemeDark:
		theme, isDark = application.Dark, true
	}
	background := application.NewRGB(0xEC, 0xEB, 0xE9)
	if isDark {
		background = application.NewRGB(0x16, 0x16, 0x15)
	}
	configureWebView()
	d.window = d.app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:  "main",
		Title: appName,
		Width: 1040, Height: 720,
		MinWidth: 840, MinHeight: 540,
		URL: "/" + testPage(),
		// Shown until the page is loaded.
		BackgroundColour:           background,
		DefaultContextMenuDisabled: true,
		// On Windows, Ctrl with + and - zooms, for people who need larger text.
		ZoomControlEnabled: true,
		// The page is still most of the time. Drawing it without the graphics card
		// takes a third of the memory and avoids trouble with some drivers.
		Linux: application.LinuxWindow{WebviewGpuPolicy: application.WebviewGpuPolicyNever},
		Windows: application.WindowsWindow{
			Theme: theme,
			CustomTheme: application.ThemeSettings{
				LightModeActive: light, LightModeInactive: light, DarkModeActive: dark, DarkModeInactive: dark,
			},
		},
	})
	window := d.window
	var native unsafe.Pointer
	window.RegisterHook(events.Common.WindowClosing, func(*application.WindowEvent) { native = window.NativeWindow() })
	window.OnWindowEvent(events.Common.WindowClosing, func(*application.WindowEvent) {
		d.mu.Lock()
		d.window = nil
		d.mu.Unlock()
		d.engine.StopMicrophoneTest()
		time.AfterFunc(closeTime, func() { releaseWindow(native) })
		d.freeMemorySoon()
	})
}

// freeMemorySoon waits until the web view has ended, or the app has started,
// and then frees what the tray doesn't need.
func (d *desktop) freeMemorySoon() {
	time.AfterFunc(settleTime, func() {
		d.mu.Lock()
		open := d.window != nil
		d.mu.Unlock()
		if open {
			return
		}
		if err := freeMemory(); err != nil {
			d.log.Warn("free memory", "error", err)
		}
	})
}
