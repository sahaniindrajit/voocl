package overlay

import (
	"testing"
	"time"
)

var start = time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)

func testScene(t *testing.T, alwaysShow bool) (*scene, *canvas) {
	t.Helper()
	c, err := newCanvas(1)
	if err != nil {
		t.Fatal(err)
	}
	return newScene(func() float32 { return 0.5 }, alwaysShow), c
}

// opaque counts pixels that aren't fully transparent.
func opaque(c *canvas) int {
	n := 0
	for i := 3; i < len(c.img.Pix); i += 4 {
		if c.img.Pix[i] != 0 {
			n++
		}
	}
	return n
}

func TestSceneIdle(t *testing.T) {
	for _, always := range []bool{false, true} {
		s, c := testScene(t, always)
		s.show(View{}, start)
		s.draw(c, start.Add(time.Second))
		if got := opaque(c) > 0; got != always {
			t.Errorf("alwaysShow=%v: something drawn = %v", always, got)
		}
		if s.visible() != always || s.animating() {
			t.Errorf("alwaysShow=%v: visible=%v animating=%v", always, s.visible(), s.animating())
		}
	}
}

func TestScenePhasesEnd(t *testing.T) {
	tests := []struct {
		name string
		view View
		ends time.Duration // 0 means it stays
	}{
		{"listening stays", View{Phase: Listening}, 0},
		{"processing stays", View{Phase: Processing}, 0},
		{"done", View{Phase: Done}, doneTime},
		{"notice", View{Phase: Notice, Message: "x"}, noticeTime},
		{"notice with retry", View{Phase: Notice, Message: "x", CanRetry: true}, retryTime},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s, c := testScene(t, false)
			s.show(tt.view, start)
			limit := tt.ends
			if limit == 0 {
				limit = time.Minute
			}
			s.draw(c, start.Add(limit-time.Millisecond))
			if !s.visible() || opaque(c) == 0 {
				t.Fatal("gone too early")
			}
			s.draw(c, start.Add(limit))
			s.draw(c, start.Add(limit+fadeTime))
			if want := tt.ends == 0; s.visible() != want {
				t.Errorf("visible after %v = %v, want %v", limit+fadeTime, s.visible(), want)
			}
		})
	}
}

func TestSceneNoticeWaitsForHover(t *testing.T) {
	s, c := testScene(t, false)
	s.show(View{Phase: Notice, Message: "x", CanRetry: true}, start)
	s.hover = ActionRetry
	s.draw(c, start.Add(time.Minute))
	if !s.visible() {
		t.Error("the notice left while the pointer was on Retry")
	}
}

func TestSceneHidesWithFade(t *testing.T) {
	s, c := testScene(t, false)
	s.show(View{Phase: Listening}, start)
	s.draw(c, start.Add(time.Second))
	s.show(View{}, start.Add(time.Second))
	s.draw(c, start.Add(time.Second+fadeTime/2))
	if opaque(c) == 0 {
		t.Error("the bar vanished without fading")
	}
	// A new recording during the fade shows the bar again.
	s.show(View{Phase: Listening, HandsFree: true}, start.Add(time.Second+fadeTime/2))
	s.draw(c, start.Add(5*time.Second))
	if !s.visible() || opaque(c) == 0 {
		t.Error("the bar didn't come back")
	}
}

func TestSceneButtons(t *testing.T) {
	tests := []struct {
		name string
		view View
		want []Action
	}{
		{"push to talk", View{Phase: Listening}, nil},
		{"hands-free", View{Phase: Listening, HandsFree: true, Started: start}, []Action{ActionStop, ActionCancel}},
		{"processing", View{Phase: Processing}, nil},
		{"plain notice", View{Phase: Notice, Message: "Copied."}, nil},
		{"retry", View{Phase: Notice, Message: "Failed.", CanRetry: true}, []Action{ActionRetry, ActionDismiss}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s, c := testScene(t, false)
			s.show(tt.view, start)
			s.draw(c, start.Add(time.Second))
			if len(s.buttons) != len(tt.want) {
				t.Fatalf("buttons = %v, want %v", s.buttons, tt.want)
			}
			pill := rect{(canvasWidth - s.width) / 2, pillCenterY - pillHeight/2, s.width, pillHeight}
			for i, b := range s.buttons {
				if b.action != tt.want[i] {
					t.Errorf("button %d = %s, want %s", i, b.action, tt.want[i])
				}
				if b.area.x < pill.x || b.area.x+b.area.w > pill.x+pill.w {
					t.Errorf("button %s at %v is outside the pill %v", b.action, b.area, pill)
				}
				x, y := b.area.x+b.area.w/2, b.area.y+b.area.h/2
				if got, ok := s.buttonAt(x, y); !ok || got != b.action {
					t.Errorf("buttonAt(center of %s) = %s, %v", b.action, got, ok)
				}
			}
			if a, ok := s.buttonAt(pill.x+5, pillCenterY); ok {
				t.Errorf("the pill's left end is a %s button", a)
			}
		})
	}
}

func TestSceneFitsLongMessages(t *testing.T) {
	s, c := testScene(t, false)
	long := "This message is far too long for the floating bar and has to be shortened so that it still fits next to the buttons"
	s.show(View{Phase: Notice, Message: long, Problem: true, CanRetry: true}, start)
	s.draw(c, start.Add(time.Second))
	if s.width > canvasWidth-20 {
		t.Errorf("pill is %v wide, want it inside the %d canvas", s.width, canvasWidth)
	}
	if got := c.ellipsize(long, maxMessage); got == long || c.textWidth(got) > maxMessage {
		t.Errorf("ellipsize() = %q", got)
	}
}

func TestSceneSamplesLevelsWhileListening(t *testing.T) {
	s, c := testScene(t, false)
	s.show(View{Phase: Listening}, start)
	for i := range 2000 {
		s.draw(c, start.Add(time.Duration(i)*16*time.Millisecond))
	}
	if len(s.levels) == 0 || len(s.levels) > 200 {
		t.Errorf("%d levels kept, want a bounded history", len(s.levels))
	}
	s.show(View{Phase: Processing}, start.Add(time.Minute))
	s.show(View{Phase: Listening}, start.Add(2*time.Minute))
	if len(s.levels) != 0 {
		t.Errorf("%d levels left from the last recording", len(s.levels))
	}
}

func TestSceneRepeatedNoticeDuringFade(t *testing.T) {
	s, c := testScene(t, false)
	notice := View{Phase: Notice, Message: "Copied."}
	s.show(notice, start)
	end := start.Add(noticeTime)
	s.draw(c, end)
	s.show(notice, end.Add(fadeTime/2))
	s.draw(c, end.Add(time.Second))
	if !s.visible() || opaque(c) == 0 {
		t.Error("the second notice was lost")
	}
}

func TestSceneIgnoresRepeatedView(t *testing.T) {
	s, _ := testScene(t, false)
	s.show(View{Phase: Processing}, start)
	s.show(View{Phase: Processing}, start.Add(time.Second))
	if !s.since.Equal(start) {
		t.Error("showing the same view restarted its animation")
	}
}
