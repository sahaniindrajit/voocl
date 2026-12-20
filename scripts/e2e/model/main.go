// Command model downloads the local speech model into a folder, the way
// Voocl does, for the end-to-end test:
//
//	go run ./scripts/e2e/model <folder>
package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"os/signal"

	"github.com/sahaniindrajit/voocl/internal/localmodel"
)

func main() { os.Exit(run()) }

func run() int {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: model <folder>")
		return 2
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	if err := download(ctx, os.Args[1]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 1
	}
	return 0
}

func download(ctx context.Context, dir string) error {
	m, err := localmodel.New(localmodel.Options{Dir: dir, Logger: slog.New(slog.NewTextHandler(os.Stderr, nil))})
	if err != nil {
		return err
	}
	if m.Ready() {
		return nil
	}
	return m.Download(ctx)
}
