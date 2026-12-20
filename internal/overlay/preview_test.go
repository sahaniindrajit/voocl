package overlay

import (
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"math"
	"os"
	"testing"
	"time"
)

// TestPreview writes a picture of every state to the file named by
// VOOCL_PREVIEW, for looking at the design without Windows.
func TestPreview(t *testing.T) {
	path := os.Getenv("VOOCL_PREVIEW")
	if path == "" {
		t.Skip("VOOCL_PREVIEW is not set")
	}
	const scale = 2
	start := time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)
	views := []View{
		{Phase: Listening, Started: start},
		{Phase: Listening, HandsFree: true, Started: start.Add(-67 * time.Second)},
		{Phase: Listening, HandsFree: true, Started: start.Add(-275 * time.Second)},
		{Phase: Processing},
		{Phase: Done},
		{Phase: Notice, Message: "Copied. Press Ctrl+V to paste."},
		{Phase: Notice, Problem: true, Message: "Add your OpenAI key in Settings."},
		{Phase: Notice, Problem: true, CanRetry: true, Message: "Couldn't reach OpenAI. Check your connection."},
		{},
	}
	rowHeight := canvasHeight * scale
	sheet := image.NewRGBA(image.Rect(0, 0, 2*canvasWidth*scale, len(views)*rowHeight))
	for i, v := range views {
		for col, bg := range []color.Color{color.Gray{0xF6}, color.Gray{0x1C}} {
			c, err := newCanvas(scale)
			if err != nil {
				t.Fatal(err)
			}
			n := 0.0
			s := newScene(func() float32 {
				n++
				return float32(math.Abs(math.Sin(n*0.37)*math.Sin(n*0.11+0.6)) * 0.95)
			}, true)
			if i == 1 {
				s.hover = ActionStop
			}
			s.show(v, start)
			for d := time.Duration(0); d < 460*time.Millisecond; d += 16 * time.Millisecond {
				s.draw(c, start.Add(d))
			}
			if v.Phase == Listening {
				s.draw(c, start.Add(3*time.Second))
			}
			area := image.Rect(col*canvasWidth*scale, i*rowHeight, (col+1)*canvasWidth*scale, (i+1)*rowHeight)
			draw.Draw(sheet, area, image.NewUniform(bg), image.Point{}, draw.Src)
			draw.Draw(sheet, area, c.img, image.Point{}, draw.Over)
		}
	}
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	if err := png.Encode(f, sheet); err != nil {
		t.Fatal(err)
	}
}
