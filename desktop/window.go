package desktop

import (
	"time"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// Colors of the window frame, matching the page (docs/DESIGN.md). The format
// is 0x00BBGGRR.
const (
	paperLight uint32 = 0x00F2F0EF
	inkLight   uint32 = 0x001C1816
	paperDark  uint32 = 0x00141312
	inkDark    uint32 = 0x00F3F0EF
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
	frame := func(paper, ink uint32) *application.WindowTheme {
		return &application.WindowTheme{TitleBarColour: &paper, TitleTextColour: &ink}
	}
	light, dark := frame(paperLight, inkLight), frame(paperDark, inkDark)
	background := application.NewRGB(0xEF, 0xF0, 0xF2)
	if d.app.Env.IsDarkMode() {
		background = application.NewRGB(0x12, 0x13, 0x14)
	}
	configureWebView()
	d.window = d.app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:  "main",
		Title: appName,
		Width: 1040, Height: 720,
		MinWidth: 840, MinHeight: 540,
		URL: "/",
		// Shown until the page is loaded.
		BackgroundColour:           background,
		DefaultContextMenuDisabled: true,
		// The page is still most of the time. Drawing it without the graphics card
		// takes a third of the memory and avoids trouble with some drivers.
		Linux: application.LinuxWindow{WebviewGpuPolicy: application.WebviewGpuPolicyNever},
		Windows: application.WindowsWindow{
			Theme: application.SystemDefault,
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
