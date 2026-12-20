// Voocl is a voice dictation app: hold a key, speak, and the text appears in
// the app you're working in.
package main

import (
	"embed"
	"fmt"
	"os"

	"github.com/sahaniindrajit/voocl/desktop"
	"github.com/sahaniindrajit/voocl/internal/provider/parakeet"
)

//go:embed all:frontend/dist
var assets embed.FS

// Set by the release build.
var (
	version = desktop.DevVersion
	pingURL string // where installs are counted, nowhere if empty
)

func main() {
	args := os.Args[1:]
	var err error
	if len(args) > 0 && args[0] == parakeet.WorkerArg {
		// The local model runs in a second process of this executable.
		err = parakeet.RunWorker(args[1:], os.Stdin, os.Stdout)
	} else if err = desktop.Run(desktop.Options{Assets: assets, Version: version, PingURL: pingURL, Args: args}); err != nil {
		desktop.ShowFatal(err)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
