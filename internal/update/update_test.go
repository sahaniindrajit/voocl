package update

import (
	"context"
	"errors"
	"log/slog"
	"slices"
	"testing"
	"testing/synctest"
	"time"
)

// fakeSource answers each check with the next result.
type fakeSource struct {
	versions  []string // "!" is an error
	download  []error
	checked   []time.Duration
	downloads int
	start     time.Time
}

func (s *fakeSource) Check(context.Context) (string, error) {
	s.checked = append(s.checked, time.Since(s.start))
	if len(s.versions) == 0 {
		return "", nil
	}
	v := s.versions[0]
	s.versions = s.versions[1:]
	if v == "!" {
		return "", errors.New("no internet")
	}
	return v, nil
}

func (s *fakeSource) Download(context.Context) error {
	s.downloads++
	if len(s.download) == 0 {
		return nil
	}
	err := s.download[0]
	s.download = s.download[1:]
	return err
}

func TestRun(t *testing.T) {
	tests := []struct {
		name      string
		versions  []string
		download  []error
		announced []string
		downloads int
		ready     string
	}{
		{"up to date", []string{"", ""}, nil, nil, 0, ""},
		{"new version", []string{"0.2.0"}, nil, []string{"0.2.0"}, 1, "0.2.0"},
		{"announced once", []string{"0.2.0", "0.2.0"}, nil, []string{"0.2.0"}, 1, "0.2.0"},
		{"newer one replaces it", []string{"0.2.0", "0.3.0"}, nil, []string{"0.2.0", "0.3.0"}, 2, "0.3.0"},
		{"check fails once", []string{"!", "0.2.0"}, nil, []string{"0.2.0"}, 1, "0.2.0"},
		{"download fails once", []string{"0.2.0", "0.2.0"}, []error{errors.New("damaged")}, []string{"0.2.0"}, 2, "0.2.0"},
		{"replacement is damaged", []string{"0.2.0", "0.3.0"}, []error{nil, errors.New("damaged")}, []string{"0.2.0"}, 2, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			synctest.Test(t, func(t *testing.T) {
				src := &fakeSource{versions: tt.versions, download: tt.download, start: time.Now()}
				var announced []string
				u := New(Options{
					Source: src, Logger: slog.New(slog.DiscardHandler),
					OnReady: func(v string) { announced = append(announced, v) },
				})
				ctx, cancel := context.WithCancel(t.Context())
				done := make(chan struct{})
				go func() { u.Run(ctx); close(done) }()
				time.Sleep(defaultDelay + defaultInterval + time.Second)
				cancel()
				<-done

				if want := []time.Duration{defaultDelay, defaultDelay + defaultInterval}; !slices.Equal(src.checked, want) {
					t.Errorf("checked after %v, want %v", src.checked, want)
				}
				if !slices.Equal(announced, tt.announced) || src.downloads != tt.downloads || u.Ready() != tt.ready {
					t.Errorf("announced %v, %d downloads, ready %q; want %v, %d, %q",
						announced, src.downloads, u.Ready(), tt.announced, tt.downloads, tt.ready)
				}
			})
		})
	}
}
