package appicon

import (
	"errors"
	"image/color"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
)

func TestStore(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "icons")
	c := clock.NewFake(time.Now())
	s := NewStore(dir, c)
	if err := s.Keep(nil); err != nil {
		t.Errorf("Keep() before the first icon: %v", err)
	}
	reads := 0
	save := func(name string, fill color.Color) {
		t.Helper()
		if err := s.Save(name, func() ([]byte, error) { reads++; return picture(t, 8, fill), nil }); err != nil {
			t.Fatal(err)
		}
	}
	save("Zen", red)
	save("Zen", blue)
	if icon, ok := s.Load("Zen"); !ok || reads != 1 || colorAt(t, icon.Data, 0, 0) != red || icon.Type() != "image/png" {
		t.Errorf("Load() = %d bytes, %v after %d reads", len(icon.Data), ok, reads)
	}
	c.Advance(lookAgain + time.Hour)
	save("Zen", blue)
	if icon, _ := s.Load("Zen"); colorAt(t, icon.Data, 0, 0) != blue {
		t.Error("the old icon stayed")
	}
	if err := s.Save("None", func() ([]byte, error) { return nil, ErrNone }); !errors.Is(err, ErrNone) {
		t.Errorf("Save() without an icon = %v", err)
	}
	save("Slack", red)
	if err := s.Keep([]string{"Slack", "None"}); err != nil {
		t.Fatal(err)
	}
	if _, ok := s.Load("Zen"); ok {
		t.Error("Zen's icon is still there")
	}
	if _, ok := s.Load("Slack"); !ok {
		t.Error("Slack's icon is gone")
	}
	if files, err := os.ReadDir(dir); err != nil || len(files) != 1 {
		t.Errorf("%d files, %v, want 1", len(files), err)
	}
}

func TestTone(t *testing.T) {
	s := NewStore(t.TempDir(), clock.NewFake(time.Now()))
	for name, tt := range map[string]struct {
		fill color.Color
		want Tone
	}{
		"black": {color.NRGBA{R: 20, G: 20, B: 20, A: 255}, Dark}, "white": {color.White, Light}, "red": {red, Mixed}, "nothing": {color.Transparent, Mixed},
	} {
		if err := s.Save(name, func() ([]byte, error) { return picture(t, 8, tt.fill), nil }); err != nil {
			t.Fatal(err)
		}
		if icon, ok := s.Load(name); !ok || icon.Tone != tt.want {
			t.Errorf("%s: tone = %q, %v, want %q", name, icon.Tone, ok, tt.want)
		}
	}
}
