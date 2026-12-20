package services

import (
	"context"
	"errors"
	"log/slog"

	"github.com/sahaniindrajit/voocl/internal/engine"
)

// Base is what every service works with.
type Base struct {
	engine *engine.Engine
	log    *slog.Logger
}

// NewBase returns a Base.
func NewBase(e *engine.Engine, log *slog.Logger) Base { return Base{engine: e, log: log} }

// message logs an error and replaces it with one the user can read. Calls that
// the UI canceled aren't worth logging.
func (b Base) message(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, context.Canceled) {
		return err
	}
	b.log.Warn("request from the window failed", "error", err)
	return errors.New(engine.Message(err))
}
