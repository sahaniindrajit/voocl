package parakeet

import (
	"slices"
	"sync"
	"sync/atomic"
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
	return h.followDrafts(t, nil)
}

func (h *harness) followDrafts(t *testing.T, onDraft func(string)) (rec *recording, look func()) {
	t.Helper()
	rec = &recording{asked: make(chan struct{}, 100)}
	h.opts.Recorded = rec.from
	ended := make(chan struct{})
	go func() { h.PrepareDrafts(t.Context(), onDraft); close(ended) }()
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
			// Time stands still during a job, or the model would seem slow.
			if len(h.busy) == 0 {
				h.clock.Advance(aheadEvery)
			}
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

func TestDraftsInPauses(t *testing.T) {
	full := speech(12, 3, 6)
	upTo := func(s float64) []int16 { return full[:int(s*sampleRate)] }
	// A pause, and then the sound of a key.
	click := slices.Clone(upTo(3.4))
	for i := range 3 * frame {
		click[len(click)-1-i] = 3000
	}
	soft := slices.Clone(upTo(3.4))
	for i := range 7 * frame {
		soft[len(soft)-1-i] = int16(300 - 600*(i%2))
	}
	tests := []struct {
		name  string
		seen  []float64 // lengths of the recording when the transcriber looks
		final []int16
		// draft is the length of the draft that's used, 0 if there's none.
		draft float64
		told  int // how often a draft was passed on
	}{
		{"no pause", []float64{1, 2}, upTo(2.5), 0, 0},
		{"ends in the pause", []float64{2, 3.25}, upTo(3.4), 3.25, 1},
		{"goes on after the pause", []float64{3.25, 4}, upTo(4.5), 0, 1},
		{"second pause", []float64{3.25, 5, 6.25}, upTo(6.4), 6.25, 2},
		{"a key can be heard", []float64{3.25}, click, 3.25, 1},
		{"a soft word", []float64{3.25}, soft, 0, 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := newTranscriber(t, "ok")
			var told atomic.Int32
			rec, look := h.followDrafts(t, func(string) { told.Add(1) })
			for _, s := range tt.seen {
				rec.set(upTo(s), false)
				for range 4 {
					look()
				}
			}
			rec.set(nil, true)
			look()
			want := len(tt.final)
			if tt.draft > 0 {
				want = int(tt.draft * sampleRate)
			}
			_, lengths, err := h.transcribe(t.Context(), tt.final)
			if err != nil || !slices.Equal(lengths, []int{want}) {
				t.Errorf("got pieces %v, %v; want one with %d samples", lengths, err, want)
			}
			if n := int(told.Load()); n != tt.told {
				t.Errorf("%d drafts were passed on, want %d", n, tt.told)
			}
		})
	}
}

func TestDraftWithACommaIsDropped(t *testing.T) {
	tr := &Transcriber{}
	tr.setDraft(0, part{[]int16{1}, "On Friday,"})
	if text, ok := tr.draftText(); ok {
		t.Errorf("draftText() = %q, want none", text)
	}
	tr.setDraft(0, part{[]int16{1}, "On Friday."})
	if text, ok := tr.draftText(); !ok || text != "On Friday." {
		t.Errorf("draftText() = %q, %t", text, ok)
	}
}
