package overlay

import (
	"testing"
	"time"
)

// BenchmarkFrame measures one frame of the busiest view. At 60 frames per
// second it must stay far below 16 ms.
func BenchmarkFrame(b *testing.B) {
	c, err := newCanvas(1.5)
	if err != nil {
		b.Fatal(err)
	}
	now := time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)
	s := newScene(func() float32 { return 0.6 }, false)
	s.show(View{Phase: Listening, HandsFree: true, Started: now}, now)
	for b.Loop() {
		now = now.Add(16 * time.Millisecond)
		s.draw(c, now)
	}
}
