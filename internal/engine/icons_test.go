package engine

import (
	"bytes"
	"image"
	"image/png"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/activeapp"
	"github.com/sahaniindrajit/voocl/internal/settings"
)

func TestAppIcons(t *testing.T) {
	var icon bytes.Buffer
	if err := png.Encode(&icon, image.NewNRGBA(image.Rect(0, 0, 4, 4))); err != nil {
		t.Fatal(err)
	}
	h := start(t, func(h *harness) {
		h.sys.app, h.sys.icon = activeapp.App{ID: "zen.exe", Name: "Zen"}, icon.Bytes()
	})
	h.dictate()
	names := func() (names []string) {
		t.Helper()
		icons, err := h.AppIcons(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		for _, i := range icons {
			if !bytes.Equal(i.Icon.Data, icon.Bytes()) {
				t.Errorf("%s has another icon", i.Name)
			}
			names = append(names, i.Name)
		}
		return names
	}
	if got := names(); len(got) != 1 || got[0] != "Zen" {
		t.Errorf("icons after a dictation = %q", got)
	}
	if open := h.OpenApps(); len(open) != 1 || open[0].Name != "Zen" || len(open[0].Icon.Data) == 0 {
		t.Errorf("OpenApps() = %+v", open)
	}

	// An app with a style keeps its icon when the history is cleared.
	setStyles := func(styles ...settings.AppStyle) {
		t.Helper()
		if err := h.UpdateSettings(t.Context(), func(s *settings.Settings) { s.AppStyles = styles }); err != nil {
			t.Fatal(err)
		}
		if err := h.ClearHistory(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	zen := settings.AppStyle{App: "zen.exe", Name: "Zen", Style: settings.StyleRaw}
	setStyles(zen)
	if got := names(); len(got) != 1 {
		t.Errorf("icons of apps with a style = %q", got)
	}
	setStyles()
	setStyles(zen)
	if got := names(); len(got) != 0 {
		t.Errorf("icons after nothing needed them = %q", got)
	}
}
