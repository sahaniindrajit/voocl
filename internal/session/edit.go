package session

import (
	"context"
	"errors"
	"fmt"

	"github.com/sahaniindrajit/voocl/internal/settings"
)

// ErrNoEditor is the error of an edit in a mode without a language model.
var ErrNoEditor = errors.New("this mode can't edit text")

// edit lets the model change the selected text the way the user said. Until
// then nothing happened to the text, so the recording is kept if this fails.
func (s *Session) edit(ctx context.Context, e transcribed, instruction string) {
	s.state = StateCleaning
	s.publish(Update{})
	gen, setup := s.gen, s.setup
	s.work(ctx, func(ctx context.Context) {
		res, err := setup.Editor.Edit(ctx, e.selection, instruction, setup.Dictionary)
		s.deliver(edited{gen: gen, clip: e.clip, res: res, err: err})
	})
}

func (s *Session) onEdited(ctx context.Context, e edited) {
	s.endWork()
	if e.err != nil {
		s.keep(e.clip)
		s.fail(e.err)
		return
	}
	s.result.Style = settings.StyleEdit
	s.result.Final = e.res.Text
	s.result.CleanupModel = e.res.Model
	s.result.InputTokens, s.result.OutputTokens = e.res.InputTokens, e.res.OutputTokens
	s.lastText = e.res.Text
	s.paste(ctx, e.res.Text)
}

// readSelection asks for the selected text. If there's none, it cancels the
// transcription that's going on meanwhile.
func (s *Session) readSelection(ctx context.Context, cancel context.CancelFunc) (string, error) {
	text, err := s.opts.Paster.Selection(ctx)
	if err != nil {
		cancel()
		return "", fmt.Errorf("get selected text: %w", err)
	}
	return text, nil
}
