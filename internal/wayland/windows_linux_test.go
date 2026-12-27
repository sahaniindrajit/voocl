package wayland

import (
	"errors"
	"log/slog"
	"slices"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/wayland/waylandtest"
)

func TestWindows(t *testing.T) {
	some := []waylandtest.Window{
		{App: "org.kde.plasmashell", State: 0x1000},
		{App: "org.kde.dolphin", Title: "Private", State: 0x2},
		{App: "", Title: "Nameless"},
		{App: "slack", Title: "Secret", State: 0x1 | 0x4},
		{App: "org.kde.konsole"},
	}
	for _, tt := range []struct {
		name    string
		desktop *waylandtest.Desktop
		want    []Window
		err     error
	}{
		{"topmost first", &waylandtest.Desktop{Windows: some}, []Window{
			{App: "org.kde.konsole"}, {App: "slack", Active: true},
			{App: "org.kde.dolphin", Hidden: true}, {App: "org.kde.plasmashell", Hidden: true},
		}, nil},
		{"no windows", &waylandtest.Desktop{Windows: []waylandtest.Window{}}, nil, nil},
		{"secret", &waylandtest.Desktop{}, nil, ErrUnsupported},
		{"too old", &waylandtest.Desktop{Windows: some, WindowVersion: 16}, nil, ErrUnsupported},
	} {
		t.Run(tt.name, func(t *testing.T) {
			waylandtest.Start(t, tt.desktop)
			c, err := Connect(t.Context(), slog.New(slog.DiscardHandler))
			if err != nil {
				t.Fatal(err)
			}
			defer c.Close()
			for range 2 { // asking again works
				got, err := c.Windows(t.Context())
				if !errors.Is(err, tt.err) || !slices.Equal(got, tt.want) {
					t.Errorf("Windows() = %+v, %v, want %+v, %v", got, err, tt.want, tt.err)
				}
			}
			if c.HasWindows() != (tt.err == nil) {
				t.Errorf("HasWindows() = %t", c.HasWindows())
			}
		})
	}
}
