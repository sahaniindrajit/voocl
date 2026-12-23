package overlay

import (
	"fmt"
	"image/color"
	"math"
	"time"
)

// Sizes in logical pixels. The canvas is larger than the pill to leave room
// for the longest message and the shadow. The pill itself stays small.
const (
	canvasWidth  = 600
	canvasHeight = 64
	pillHeight   = 32
	pillCenterY  = canvasHeight / 2
	padding      = 12

	barWidth  = 3
	barPitch  = 5 // distance between bars
	barMin    = 3
	barMax    = 16
	dotRadius = 3
	dotGap    = 8 // between the red dot and what follows it

	buttonSize   = 22
	buttonGap    = 3
	buttonMargin = (pillHeight - buttonSize) / 2 // around a button at the pill's end
	clockRoom    = 28                            // for the elapsed time, "0:00" to "5:00"
	controlsGap  = 8                             // between the wave, the time and the buttons
	maxMessage   = 380
)

// Pill widths. Listening fits the dot and about nine level bars; hands-free
// adds the time and the stop and cancel buttons.
const (
	listeningWidth  = 84
	handsFreeWidth  = 148
	processingWidth = 56
	controlsWidth   = buttonMargin + 2*buttonSize + buttonGap + controlsGap + clockRoom + controlsGap
)

// Timing of the animations.
const (
	sampleEvery = 50 * time.Millisecond // one level bar
	fadeTime    = 110 * time.Millisecond
	resizeTime  = 180 * time.Millisecond
	checkTime   = 220 * time.Millisecond
)

var (
	ink   = color.NRGBA{0x15, 0x1B, 0x17, 0xF2}
	edge  = color.NRGBA{0xFF, 0xFF, 0xFF, 0x1F}
	paper = color.NRGBA{0xF1, 0xF5, 0xEE, 0xFF}
	live  = color.NRGBA{0xF0, 0x4B, 0x3E, 0xFF}
	amber = color.NRGBA{0xF2, 0xB5, 0x3C, 0xFF}
)

type button struct {
	action Action
	area   rect
}

// scene turns views into pictures. It keeps the animation state between
// frames and isn't safe for concurrent use.
type scene struct {
	level      func() float32
	alwaysShow bool

	view    View
	since   time.Time // when view was set
	width   float32   // current pill width
	from    float32   // pill width when view was set
	leaving time.Time // when the bar started to fade out, zero if it isn't

	levels     []float32 // newest last
	nextSample time.Time

	buttons []button
	hover   Action
}

func newScene(level func() float32, alwaysShow bool) *scene {
	return &scene{level: level, alwaysShow: alwaysShow}
}

// show switches to v.
func (s *scene) show(v View, now time.Time) {
	if v == s.view && !s.since.IsZero() && s.leaving.IsZero() {
		return
	}
	wasListening := s.view.Phase == Listening
	if v.Phase == Idle && s.view.Phase != Idle && !s.alwaysShow {
		// Keep drawing the old view while it fades out.
		if s.leaving.IsZero() {
			s.leaving = now
		}
		return
	}
	if v.Phase == Listening && (!wasListening || !s.leaving.IsZero()) {
		s.levels = s.levels[:0]
		s.nextSample = now
	}
	if s.view.Phase == Idle || !s.leaving.IsZero() {
		s.from = 0 // appear at full width instead of growing
	} else {
		s.from = s.width
	}
	s.view, s.since, s.leaving = v, now, time.Time{}
}

// visible reports whether there's anything to draw.
func (s *scene) visible() bool { return s.view.Phase != Idle || s.alwaysShow }

// animating reports whether the picture changes over time. A static picture
// needs no frames.
func (s *scene) animating() bool { return s.view.Phase != Idle }

// buttonAt returns the button at a point of the canvas.
func (s *scene) buttonAt(x, y float32) (Action, bool) {
	for _, b := range s.buttons {
		if b.area.contains(x, y) {
			return b.action, true
		}
	}
	return "", false
}

// draw paints the picture for this moment.
func (s *scene) draw(c *canvas, now time.Time) {
	c.clear()
	s.buttons = s.buttons[:0]
	s.expire(now)
	alpha := progress(now.Sub(s.since), fadeTime)
	if s.from > 0 {
		alpha = 1
	}
	if !s.leaving.IsZero() {
		left := progress(now.Sub(s.leaving), fadeTime)
		if left == 1 {
			s.view, s.since, s.leaving = View{}, now, time.Time{}
			alpha = 1
		} else {
			alpha = 1 - left
		}
	}
	if s.view.Phase == Idle {
		if s.alwaysShow {
			s.drawIdle(c, alpha)
		}
		return
	}

	target := s.targetWidth(c)
	s.width = target
	if s.from > 0 {
		s.width = s.from + (target-s.from)*easeOut(progress(now.Sub(s.since), resizeTime))
	}
	pill := rect{(canvasWidth - s.width) / 2, pillCenterY - pillHeight/2, s.width, pillHeight}
	drawPill(c, pill, alpha)

	// New content fades in as the pill changes size.
	content := alpha * progress(now.Sub(s.since)-fadeTime/3, fadeTime)
	switch s.view.Phase {
	case Listening:
		s.drawListening(c, pill, content, now)
	case Processing:
		drawProcessing(c, pill, content, now.Sub(s.since))
	case Done:
		drawCheck(c, pill, alpha, now.Sub(s.since))
	case Notice:
		s.drawNotice(c, pill, content)
	case Idle:
	}
}

// expire ends phases that only show for a moment. A notice stays while the
// pointer is on one of its buttons.
func (s *scene) expire(now time.Time) {
	var limit time.Duration
	switch {
	case s.view.Phase == Done:
		limit = doneTime
	case s.view.Phase == Notice && s.hover != "":
		return
	case s.view.Phase == Notice && s.view.CanRetry:
		limit = retryTime
	case s.view.Phase == Notice:
		limit = noticeTime
	default:
		return
	}
	if now.Sub(s.since) >= limit {
		s.show(View{}, now)
	}
}

func (s *scene) targetWidth(c *canvas) float32 {
	switch s.view.Phase {
	case Listening:
		if s.view.HandsFree {
			return handsFreeWidth
		}
		return listeningWidth
	case Processing:
		return processingWidth
	case Notice:
		w := 2*padding + c.textWidth(s.message(c))
		if s.view.Problem {
			w += 2*dotRadius + dotGap
		}
		if s.view.CanRetry {
			w += controlsGap + c.textWidth(retryLabel) + 2*retryPadding + buttonGap + buttonSize + buttonMargin - padding
		}
		return w
	case Done, Idle:
	}
	return pillHeight
}

// drawPill draws the empty pill. The canvas must be clear.
func drawPill(c *canvas, r rect, alpha float32) {
	if alpha == 1 && c.backdropWidth == r.w {
		copy(c.img.Pix, c.backdrop.Pix)
		return
	}
	// A soft shadow: a stack of faint, growing pills.
	const layers = 8
	for i := range layers {
		sh := r.inset(-float32(layers - i))
		sh.y += 2
		c.roundRect(sh, sh.h/2, color.NRGBA{0, 0, 0, uint8(4 * alpha)})
	}
	// The light edge keeps the pill visible on dark backgrounds.
	c.roundRect(r.inset(-1), r.h/2+1, fade(edge, alpha))
	c.roundRect(r, r.h/2, fade(ink, alpha))
	if alpha == 1 {
		copy(c.backdrop.Pix, c.img.Pix)
		c.backdropWidth = r.w
	}
}

func (s *scene) drawIdle(c *canvas, alpha float32) {
	r := rect{(canvasWidth - 44) / 2, pillCenterY + pillHeight/2 - 8, 44, 8}
	c.roundRect(r.inset(-1), 5, fade(edge, alpha))
	c.roundRect(r, 4, fade(ink, 0.6*alpha))
}

func (s *scene) drawListening(c *canvas, pill rect, alpha float32, now time.Time) {
	for !s.nextSample.After(now) {
		s.levels = append(s.levels, s.level())
		s.nextSample = s.nextSample.Add(sampleEvery)
	}
	const keep = 64
	if n := len(s.levels); n > 2*keep {
		s.levels = append(s.levels[:0], s.levels[n-keep:]...)
	}

	x := pill.x + padding
	c.circle(x+dotRadius, pillCenterY, dotRadius, fade(live, alpha))
	wave := rect{x: x + 2*dotRadius + dotGap}
	wave.w = pill.x + pill.w - padding - wave.x
	if s.view.HandsFree {
		wave.w = pill.x + pill.w - controlsWidth - wave.x
		s.drawControls(c, pill, alpha, now.Sub(s.view.Started))
	}
	s.drawWave(c, wave, alpha, now)
}

// drawWave draws the recent levels as bars that scroll to the left.
func (s *scene) drawWave(c *canvas, area rect, alpha float32, now time.Time) {
	shift := float32(1) - float32(s.nextSample.Sub(now))/float32(sampleEvery)
	count := int(area.w/barPitch) + 1
	for i := range count {
		x := area.x + area.w - barWidth - (float32(i)+shift-1)*barPitch
		level := float32(0)
		if n := len(s.levels) - 1 - i; n >= 0 {
			level = s.levels[n]
		}
		if i == 0 {
			level *= shift // the newest bar grows in
		}
		h := barMin + (barMax-barMin)*level
		// Bars fade out toward the edges instead of popping in and out.
		near := min(x-area.x, area.x+area.w-barWidth-x)
		a := alpha * min(max(near/12+0.3, 0), 1)
		if x < area.x-barPitch {
			continue
		}
		c.roundRect(rect{x, pillCenterY - h/2, barWidth, h}, barWidth/2.0, fade(paper, a*(0.45+0.55*min(level*3, 1))))
	}
}

// drawControls draws the elapsed time and the stop and cancel buttons.
func (s *scene) drawControls(c *canvas, pill rect, alpha float32, elapsed time.Duration) {
	right := pill.x + pill.w - buttonMargin
	cancel := rect{right - buttonSize, pillCenterY - buttonSize/2, buttonSize, buttonSize}
	stop := cancel
	stop.x -= buttonSize + buttonGap
	s.drawButton(c, ActionStop, stop, alpha, true)
	const square = 8
	c.roundRect(rect{stop.x + (buttonSize-square)/2, stop.y + (buttonSize-square)/2, square, square}, 2, fade(paper, alpha))
	s.drawButton(c, ActionCancel, cancel, alpha, false)
	drawCross(c, cancel, alpha)

	seconds := int(max(elapsed, 0) / time.Second)
	clock := fmt.Sprintf("%d:%02d", seconds/60, seconds%60)
	col := paper
	if elapsed >= warnAfter {
		col = amber
	}
	c.text(clock, stop.x-controlsGap-c.textWidth(clock), pillCenterY, fade(col, alpha))
}

// drawButton registers a button and draws its background.
func (s *scene) drawButton(c *canvas, a Action, area rect, alpha float32, filled bool) {
	s.buttons = append(s.buttons, button{a, area})
	bg := float32(0)
	if filled {
		bg = 0.14
	}
	if s.hover == a {
		bg += 0.14
	}
	c.roundRect(area, area.h/2, fade(paper, bg*alpha))
}

func drawCross(c *canvas, area rect, alpha float32) {
	x, y := area.x+area.w/2, area.y+area.h/2
	const d = 3.5
	col := fade(paper, 0.75*alpha)
	c.line(x-d, y-d, x+d, y+d, 1.6, col)
	c.line(x-d, y+d, x+d, y-d, 1.6, col)
}

// drawProcessing draws five dots with a wave running through them: the level
// bars, with the voice gone.
func drawProcessing(c *canvas, pill rect, alpha float32, elapsed time.Duration) {
	const bars = 5
	const period = 1.1 // seconds
	left := pill.x + (pill.w-(bars-1)*7-barWidth)/2
	for i := range bars {
		phase := elapsed.Seconds()/period - float64(i)*0.13
		wave := math.Max(0, math.Sin(2*math.Pi*phase))
		h := float32(barMin + 9*wave*wave)
		c.roundRect(rect{left + float32(i)*7, pillCenterY - h/2, barWidth, h}, barWidth/2.0, fade(paper, alpha*float32(0.5+0.5*wave)))
	}
}

// drawCheck draws a check mark stroke by stroke.
func drawCheck(c *canvas, pill rect, alpha float32, elapsed time.Duration) {
	p := easeOut(progress(elapsed-fadeTime/2, checkTime))
	x, y := pill.x+pill.w/2, float32(pillCenterY)
	col := fade(paper, alpha)
	const split = 0.35 // share of the stroke before the corner
	first := min(p/split, 1)
	c.line(x-6, y, x-6+4.5*first, y+4.5*first, 2.2, col)
	if p > split {
		second := (p - split) / (1 - split)
		c.circle(x-1.5, y+4.5, 1.1, col)
		c.line(x-1.5, y+4.5, x-1.5+8*second, y+4.5-9*second, 2.2, col)
	}
}

const (
	retryLabel   = "Retry"
	retryPadding = 10 // left and right of the label
)

func (s *scene) message(c *canvas) string { return c.ellipsize(s.view.Message, maxMessage) }

func (s *scene) drawNotice(c *canvas, pill rect, alpha float32) {
	x := pill.x + padding
	if s.view.Problem {
		c.circle(x+dotRadius, pillCenterY, dotRadius, fade(live, alpha))
		x += 2*dotRadius + dotGap
	}
	text := s.message(c)
	c.text(text, x, pillCenterY, fade(paper, alpha))
	if !s.view.CanRetry {
		return
	}
	x += c.textWidth(text) + controlsGap
	retry := rect{x, pillCenterY - buttonSize/2, c.textWidth(retryLabel) + 2*retryPadding, buttonSize}
	s.drawButton(c, ActionRetry, retry, alpha, true)
	c.text(retryLabel, retry.x+retryPadding, pillCenterY, fade(paper, alpha))
	dismiss := rect{retry.x + retry.w + buttonGap, retry.y, buttonSize, buttonSize}
	s.drawButton(c, ActionDismiss, dismiss, alpha, false)
	drawCross(c, dismiss, alpha)
}

// progress returns how far elapsed is through total, from 0 to 1.
func progress(elapsed, total time.Duration) float32 {
	return min(max(float32(elapsed)/float32(total), 0), 1)
}

func easeOut(p float32) float32 {
	q := 1 - p
	return 1 - q*q*q
}
