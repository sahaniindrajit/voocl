package parakeet

import (
	"slices"
	"sync"
	"testing"
	"time"
)

// recording is a running recording that tests extend.
type recording struct {
	mu      sync.Mutex
	samples []int16
	stopped bool
	asked   chan struct{} // gets a value whenever the transcriber looked
}

func (r *recording) from(i int) ([]int16, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	defer func() { r.asked <- struct{}{} }()
	if r.stopped {
		return nil, false
	}
	return slices.Clone(r.samples[min(i, len(r.samples)):]), true
}

func (r *recording) set(samples []int16, stopped bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.samples, r.stopped = samples, stopped
}

// follow starts a recording and returns a function that waits until the
// transcriber has seen what's recorded so far.
func (h *harness) follow(t *testing.T) (rec *recording, look func()) {
	t.Helper()
	rec = &recording{asked: make(chan struct{}, 100)}
	h.opts.Recorded = rec.from
	ended := make(chan struct{})
	go func() { h.Prepare(t.Context()); close(ended) }()
	t.Cleanup(func() {
		rec.set(nil, true)
		for {
			select {
			case <-ended:
				return
			case <-time.After(time.Millisecond):
				h.clock.Advance(aheadEvery)
			}
		}
	})
	return rec, func() {
		t.Helper()
		limit := time.After(10 * time.Second)
		for {
			h.clock.Advance(aheadEvery)
			select {
			case <-rec.asked:
				return
			case <-time.After(time.Millisecond): // not waiting on the clock yet
			case <-limit:
				t.Fatal("the transcriber doesn't look at the recording")
			}
		}
	}
}

func TestWorksAhead(t *testing.T) {
	full := speech(35, 10, 22)
	seconds := func(s float64) int { return int(s * sampleRate) }
	tests := []struct {
		name string
		// seen are the lengths of the recording when the transcriber looks.
		seen []float64
		// want are the lengths of the pieces: the ones done ahead first.
		ahead, want int
	}{
		{"too short", []float64{3, 9}, 0, 3},
		{"first pause", []float64{9, 14}, 1, 3},
		{"two pauses", []float64{14, 26}, 2, 3},
		{"two parts at once", []float64{35}, 2, 3},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newTranscriber(t, "ok")
			rec, look := h.follow(t)
			for _, s := range tt.seen {
				rec.set(full[:seconds(s)], false)
				look()
				look() // the piece from the first look is done now
				look()
			}
			rec.set(nil, true)
			look()
			if n := len(h.ahead.done); n != tt.ahead {
				t.Errorf("%d pieces were done ahead, want %d", n, tt.ahead)
			}
			_, lengths, err := h.transcribe(t.Context(), full)
			total := 0
			for _, n := range lengths {
				total += n
			}
			if err != nil || len(lengths) != tt.want || total != len(full) {
				t.Errorf("got pieces %v, %v; want %d with %d samples", lengths, err, tt.want, len(full))
			}
			// Nothing is left for the next recording.
			if _, lengths, err := h.transcribe(t.Context(), speech(3)); err != nil || len(lengths) != 1 {
				t.Errorf("next recording gave %v, %v", lengths, err)
			}
		})
	}
}

func TestPartsOfAnotherRecordingAreIgnored(t *testing.T) {
	h := newTranscriber(t, "ok")
	rec, look := h.follow(t)
	rec.set(speech(14, 10), false)
	look()
	look() // the piece from the first look is done now
	if len(h.ahead.done) != 1 {
		t.Fatal("nothing was done ahead")
	}
	other := speech(18, 5)
	other[0]++
	if _, lengths, err := h.transcribe(t.Context(), other); err != nil || !slices.Equal(lengths, []int{len(other)}) {
		t.Errorf("got %v, %v; want one piece with %d samples", lengths, err, len(other))
	}
}

func TestFinishedPart(t *testing.T) {
	quiet := make([]int16, 30*sampleRate)
	tests := []struct {
		name    string
		samples []int16
		want    float64 // seconds, 0 for none
	}{
		{"nothing", nil, 0},
		{"pause comes too early", speech(12, 4), 0},
		{"pause is too close to the end", speech(12, 11), 0},
		{"clear pause", speech(14, 10), 10.2},
		{"no pause yet", speech(19), 0},
		{"no pause for too long", speech(23), 14},
		{"silence", quiet, 8.2},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := float64(finishedPart(tt.samples)) / sampleRate
			tolerance := 0.2
			if tt.name == "no pause for too long" {
				tolerance = 6 // anywhere between 8 and 20 seconds
			}
			if got < tt.want-tolerance || got > tt.want+tolerance || tt.want == 0 && got != 0 {
				t.Errorf("cut after %.1f s, want %.1f", got, tt.want)
			}
		})
	}
}
