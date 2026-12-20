package services

import (
	"context"
	"errors"

	"github.com/sahaniindrajit/voocl/internal/localmodel"
)

// Model manages the local speech model.
type Model struct{ Base }

// ModelStatus is the state of the local model. Sizes are in bytes.
type ModelStatus struct {
	State localmodel.State `json:"state"`
	Done  int64            `json:"done"`
	Total int64            `json:"total"`
}

// ModelStatusOf converts a status for the UI.
func ModelStatusOf(s localmodel.Status) ModelStatus { return ModelStatus{s.State, s.Done, s.Total} }

// Status returns the current state.
func (m *Model) Status() ModelStatus { return ModelStatusOf(m.engine.ModelStatus()) }

// Download downloads the model and returns when it's done or paused. It goes
// on when the window is closed.
func (m *Model) Download(ctx context.Context) error {
	err := m.engine.DownloadModel(context.WithoutCancel(ctx))
	if errors.Is(err, context.Canceled) {
		return nil // paused
	}
	return m.message(err)
}

// Pause stops the download. The next one continues from there.
func (m *Model) Pause() { m.engine.CancelDownload() }

// Remove deletes the model from this computer.
func (m *Model) Remove(ctx context.Context) error { return m.message(m.engine.RemoveModel(ctx)) }
