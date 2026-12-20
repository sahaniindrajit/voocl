package main

import (
	"embed"
	"log"
	"os"

	"github.com/wailsapp/wails/v3/pkg/application"

	"github.com/sahaniindrajit/voocl/internal/provider/parakeet"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// The local model runs in a second process of this executable.
	if len(os.Args) > 1 && os.Args[1] == parakeet.WorkerArg {
		if err := parakeet.RunWorker(os.Args[2:], os.Stdin, os.Stdout); err != nil {
			log.Fatal(err)
		}
		return
	}

	app := application.New(application.Options{
		Name:        "Voocl",
		Description: "Open-source BYOK voice dictation",
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	// Placeholder window until the tray icon exists (see ROADMAP.md, M1).
	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:  "Voocl",
		Width:  480,
		Height: 320,
		// Without a colour the window is black, hiding the page's black text.
		BackgroundColour: application.NewRGB(255, 255, 255),
		URL:              "/",
	})

	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
