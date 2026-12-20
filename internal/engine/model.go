package engine

import (
	"context"
	"errors"

	"github.com/sahaniindrajit/voocl/internal/localmodel"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

// ModelStatus returns the state of the local model.
func (e *Engine) ModelStatus() localmodel.Status { return e.parts.model.Status() }

func (e *Engine) onModelChange(s localmodel.Status) { e.emit(Event{Kind: EventModel, Model: s}) }

// DownloadModel downloads the local model and returns when it's done.
// Canceling ctx, CancelDownload and quitting pause it.
func (e *Engine) DownloadModel(ctx context.Context) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	e.mu.Lock()
	if e.closing || e.cancelDownload != nil {
		e.mu.Unlock()
		return nil // one is running already
	}
	e.cancelDownload = cancel
	e.jobs.Add(1)
	e.mu.Unlock()
	defer func() {
		e.mu.Lock()
		e.cancelDownload = nil
		e.mu.Unlock()
		e.jobs.Done()
	}()
	err := e.parts.model.Download(ctx)
	if err != nil && ctx.Err() == nil {
		e.log.Error("download local model", "error", err)
	}
	if errors.Is(err, context.Canceled) {
		return nil
	}
	return err
}

// CancelDownload pauses the download. The next one continues where it stopped.
func (e *Engine) CancelDownload() {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.cancelDownload != nil {
		e.cancelDownload()
	}
}

// continueDownload picks up a download that was interrupted by quitting.
func (e *Engine) continueDownload(ctx context.Context) {
	st := e.parts.model.Status()
	if e.Settings().Mode == settings.ModeOpenAI || st.State != localmodel.StateMissing || st.Done == 0 {
		return
	}
	e.jobs.Go(func() {
		// DownloadModel logs problems, and Settings offers to try again.
		_ = e.DownloadModel(ctx)
	})
}

// RemoveModel deletes the local model's files.
func (e *Engine) RemoveModel(ctx context.Context) error {
	if err := e.parts.speech.Unload(ctx); err != nil {
		return err
	}
	return e.parts.model.Remove()
}
