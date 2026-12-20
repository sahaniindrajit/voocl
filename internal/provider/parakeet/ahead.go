package parakeet

import (
	"context"
	"slices"
	"strings"
	"time"
)

// While the user is still speaking, finished parts are transcribed already, so
// the wait at the end doesn't grow with the length of the recording.

// aheadEvery is how often the recording is checked for a finished part.
const aheadEvery = 500 * time.Millisecond

// part is a transcribed piece of a recording.
type part struct {
	samples []int16
	text    string
}

// parts are what's done of the current recording, from its start.
type parts struct {
	recording int // counts recordings, so a canceled one can't add to the next
	done      []part
}

// workAhead transcribes the running recording until it ends.
func (t *Transcriber) workAhead(ctx context.Context) {
	t.mu.Lock()
	t.ahead = parts{recording: t.ahead.recording + 1}
	recording := t.ahead.recording
	t.mu.Unlock()

	done := 0
	for t.wait(ctx, aheadEvery) {
		samples, running := t.opts.Recorded(done)
		if !running || !t.isCurrent(recording) {
			return
		}
		cut := finishedPart(samples)
		if cut == 0 {
			continue
		}
		piece := slices.Clone(samples[:cut])
		err := t.job(ctx, func() error {
			text, err := t.transcribeLoud(piece)
			if err == nil {
				t.addPart(recording, part{piece, text})
			}
			return err
		})
		if err != nil {
			// Transcribe does the rest and reports the error if it persists.
			if ctx.Err() == nil {
				t.log.Warn("transcribe while recording", "error", err)
			}
			return
		}
		done += cut
	}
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
	}
}

// takeParts returns the texts of what's already done of a recording, and the
// samples that are left. The parts are compared with the recording, because
// they could belong to another one, such as a canceled one.
func (t *Transcriber) takeParts(samples []int16) (texts []string, rest []int16) {
	t.mu.Lock()
	ahead := t.ahead.done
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
	return texts, rest
}

// join puts the texts of pieces together.
func join(texts []string) string {
	texts = slices.DeleteFunc(texts, func(s string) bool { return s == "" })
	return strings.Join(texts, " ")
}
