package parakeet

import (
	"context"
	"slices"
	"strings"
	"time"
)

// While the user is still speaking, finished parts are transcribed already, so
// the wait at the end doesn't grow with the length of the recording. In every
// pause, the rest is transcribed too, as a draft: if the recording ends there,
// the text is ready.

// aheadEvery is how often the recording is checked for a finished part or a
// pause.
const aheadEvery = 100 * time.Millisecond

// part is a transcribed piece of a recording.
type part struct {
	samples []int16
	text    string
}

// parts are what's done of the current recording, from its start.
type parts struct {
	recording int // counts recordings, so a canceled one can't add to the next
	done      []part
	// draft is what follows them, up to the last pause. It's only right if
	// nothing more is said.
	draft part
}

// workAhead transcribes the running recording until it ends. onDraft gets the
// text so far in a pause, and may be nil.
func (t *Transcriber) workAhead(ctx context.Context, onDraft func(text string)) {
	t.mu.Lock()
	t.ahead = parts{recording: t.ahead.recording + 1}
	recording := t.ahead.recording
	t.mu.Unlock()

	done := 0             // samples in finished parts
	var pending []int16   // recorded after them
	drafted, told := 0, 0 // how much of pending the last draft covers, and the last one onDraft got
	justDrafted := false
	for justDrafted || t.wait(ctx, aheadEvery) {
		justDrafted = false
		more, running := t.opts.Recorded(done + len(pending))
		if !running || !t.isCurrent(recording) {
			return
		}
		pending = append(pending, more...)
		var err error
		if cut := finishedPart(pending); cut > 0 {
			err = t.pieceAhead(ctx, recording, pending[:cut], t.addPart)
			done += cut
			pending = slices.Clone(pending[cut:])
			drafted, told = 0, 0
		} else if len(pending) <= maxPiece && isPause(pending, pauseFor(t.timeFor(pending))) {
			if drafted == 0 || !staysQuiet(pending, drafted) {
				err = t.pieceAhead(ctx, recording, pending, t.setDraft)
				drafted, justDrafted = len(pending), true
			} else if told != drafted && onDraft != nil {
				// Still quiet after the draft was done, so this may be the end.
				told = drafted
				if text, ok := t.draftText(); ok {
					onDraft(text)
				}
			}
		}
		if err != nil {
			// Transcribe does the rest and reports the error if it persists.
			if ctx.Err() == nil {
				t.log.Warn("transcribe while recording", "error", err)
			}
			return
		}
	}
}

// pieceAhead transcribes a piece of the running recording and passes it to add,
// unless the recording has been transcribed by then.
func (t *Transcriber) pieceAhead(ctx context.Context, recording int, samples []int16, add func(recording int, p part)) error {
	piece := slices.Clone(samples)
	return t.job(ctx, func() error {
		if !t.isCurrent(recording) {
			return nil
		}
		text, err := t.transcribeLoud(piece)
		if err == nil {
			add(recording, part{piece, text})
		}
		return err
	})
}

// wait returns false if ctx was canceled.
func (t *Transcriber) wait(ctx context.Context, d time.Duration) bool {
	over := make(chan struct{})
	timer := t.opts.Clock.AfterFunc(d, func() { close(over) })
	defer timer.Stop()
	select {
	case <-over:
		return true
	case <-ctx.Done():
		return false
	}
}

func (t *Transcriber) isCurrent(recording int) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	return t.ahead.recording == recording
}

func (t *Transcriber) addPart(recording int, p part) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.ahead.recording == recording {
		t.ahead.done = append(t.ahead.done, p)
		t.ahead.draft = part{}
	}
}

// setDraft keeps a draft, but not one that ends with a comma: with more of the
// pause, the model may write a full stop.
func (t *Transcriber) setDraft(recording int, p part) {
	if strings.HasSuffix(p.text, ",") {
		p = part{}
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.ahead.recording == recording {
		t.ahead.draft = p
	}
}

// timeFor returns how long samples take to transcribe on this computer, going by
// the last piece. It's 0 before the first one.
func (t *Transcriber) timeFor(samples []int16) time.Duration {
	t.mu.Lock()
	defer t.mu.Unlock()
	return time.Duration(t.pace * float64(len(samples)))
}

// draftText returns the text of the running recording up to the last draft. ok
// is false if that wasn't kept.
func (t *Transcriber) draftText() (text string, ok bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if len(t.ahead.draft.samples) == 0 {
		return "", false
	}
	var texts []string
	for _, p := range t.ahead.done {
		texts = append(texts, p.text)
	}
	return join(append(texts, t.ahead.draft.text)), true
}

// takeParts returns the texts of what's already done of a recording, and the
// samples that are left. The parts are compared with the recording, because
// they could belong to another one, such as a canceled one.
func (t *Transcriber) takeParts(samples []int16) (texts []string, rest []int16) {
	t.mu.Lock()
	ahead, draft := t.ahead.done, t.ahead.draft
	t.ahead = parts{recording: t.ahead.recording + 1}
	t.mu.Unlock()
	rest = samples
	for _, p := range ahead {
		if len(rest) < len(p.samples) || !slices.Equal(rest[:len(p.samples)], p.samples) {
			return nil, samples
		}
		texts = append(texts, p.text)
		rest = rest[len(p.samples):]
	}
	if n := len(draft.samples); n > 0 && n <= len(rest) && slices.Equal(rest[:n], draft.samples) && staysQuiet(rest, n) {
		return append(texts, draft.text), nil
	}
	return texts, rest
}

// join puts the texts of pieces together.
func join(texts []string) string {
	texts = slices.DeleteFunc(texts, func(s string) bool { return s == "" })
	return strings.Join(texts, " ")
}
