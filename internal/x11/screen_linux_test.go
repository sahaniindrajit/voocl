package x11

import (
	"image"
	"testing"
)

func TestParseScale(t *testing.T) {
	for resources, want := range map[string]float32{
		"": 1, "Xft.dpi:\t192\n": 2, "Xcursor.size: 24\nXft.dpi: 120": 1.25, "Xft.dpi: 48": 1, "Xft.dpi: many": 1, "Xft.dpi: 9600": 4,
	} {
		if got := parseScale(resources); got != want {
			t.Errorf("parseScale(%q) = %v, want %v", resources, got, want)
		}
	}
}

func TestWorkArea(t *testing.T) {
	left, right := image.Rect(0, 0, 1920, 1080), image.Rect(1920, 0, 4480, 1440)
	whole := image.Rect(0, 0, 4480, 1440)
	nowhere := image.Pt(-1, -1)
	tests := []struct {
		name     string
		monitors []image.Rectangle
		desktop  image.Rectangle
		at       image.Point
		want     image.Rectangle
	}{
		{"no monitors known", nil, image.Rectangle{}, nowhere, whole},
		{"panel at the bottom", nil, image.Rect(0, 0, 4480, 1400), nowhere, image.Rect(0, 0, 4480, 1400)},
		{"window on the second monitor", []image.Rectangle{left, right}, whole, image.Pt(2000, 100), right},
		{"no window", []image.Rectangle{right, left}, whole, nowhere, right},
		{"panel on one monitor", []image.Rectangle{left, right}, image.Rect(0, 0, 4480, 1400), image.Pt(2000, 100), image.Rect(1920, 0, 4480, 1400)},
	}
	for _, tt := range tests {
		if got := workArea(tt.monitors, whole, tt.desktop, tt.at); got != tt.want {
			t.Errorf("%s: %v, want %v", tt.name, got, tt.want)
		}
	}
}
