package openai

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/provider"
)

const testKey = "sk-test"

func newTestClient(t *testing.T, opts Options, h http.HandlerFunc) *Client {
	t.Helper()
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	opts.APIKey, opts.HTTP, opts.BaseURL = testKey, srv.Client(), srv.URL
	c, err := New(opts)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func TestNewNeedsKey(t *testing.T) {
	_, err := New(Options{APIKey: "  ", HTTP: http.DefaultClient})
	if provider.KindOf(err) != provider.KindNoKey {
		t.Errorf("New() = %v, want KindNoKey", err)
	}
	if _, err := New(Options{APIKey: "k"}); err == nil {
		t.Error("New() without an HTTP client succeeded, want an error")
	}
}

func TestTranscribeRequest(t *testing.T) {
	clip := audio.Clip{Samples: []int16{1, 2, 3}, SampleRate: audio.SampleRate}
	dictionary := []string{"Supabase", " a<b>\r\nc ", "", "<>"}
	tests := []struct {
		model string
		want  map[string][]string
	}{
		{"gpt-transcribe", map[string][]string{
			"model": {"gpt-transcribe"}, "response_format": {"json"},
			"languages[]": {"en"}, "keywords[]": {"Supabase", "a b c"},
		}},
		{"whisper-1", map[string][]string{
			"model": {"whisper-1"}, "response_format": {"json"},
			"language": {"en"}, "prompt": {"Vocabulary: Supabase, a b c."},
		}},
	}
	for _, tt := range tests {
		t.Run(tt.model, func(t *testing.T) {
			c := newTestClient(t, Options{TranscribeModel: tt.model}, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/audio/transcriptions" || r.Header.Get("Authorization") != "Bearer "+testKey {
					t.Errorf("request to %s with %q", r.URL.Path, r.Header.Get("Authorization"))
				}
				if err := r.ParseMultipartForm(1 << 20); err != nil {
					t.Errorf("parse form: %v", err)
					return
				}
				for name, want := range tt.want {
					if got := r.MultipartForm.Value[name]; !slices.Equal(got, want) {
						t.Errorf("field %s = %q, want %q", name, got, want)
					}
				}
				if len(r.MultipartForm.Value) != len(tt.want) {
					t.Errorf("fields = %v, want only %v", r.MultipartForm.Value, tt.want)
				}
				f, header, err := r.FormFile("file")
				if err != nil {
					t.Errorf("file: %v", err)
					return
				}
				defer f.Close()
				data, err := io.ReadAll(f)
				if err != nil || !bytes.Equal(data, clip.WAV()) || !strings.HasSuffix(header.Filename, ".wav") {
					t.Errorf("uploaded %d bytes as %q (%v), want the clip as WAV", len(data), header.Filename, err)
				}
				_, _ = io.WriteString(w, `{"text":"hello","languages":[{"code":"en"}]}`)
			})
			got, err := c.Transcribe(t.Context(), clip, provider.TranscribeOptions{Dictionary: dictionary})
			if err != nil {
				t.Fatalf("Transcribe() = %v", err)
			}
			if want := (provider.Transcript{Text: "hello", Model: tt.model}); got != want {
				t.Errorf("Transcribe() = %+v, want %+v", got, want)
			}
		})
	}
}

func TestTranscribeError(t *testing.T) {
	c := newTestClient(t, Options{TranscribeModel: "gpt-transcribe"}, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
	})
	_, err := c.Transcribe(t.Context(), audio.Clip{}, provider.TranscribeOptions{})
	if provider.KindOf(err) != provider.KindKeyRejected {
		t.Errorf("Transcribe() = %v, want KindKeyRejected", err)
	}
}

func TestKeywordsAreLimited(t *testing.T) {
	if got := len(keywords(slices.Repeat([]string{"word"}, 500))); got != maxKeywords {
		t.Errorf("%d keywords, want %d", got, maxKeywords)
	}
}

func TestCheckKey(t *testing.T) {
	tests := []struct {
		status int
		want   provider.Kind
	}{
		{http.StatusOK, ""},
		{http.StatusUnauthorized, provider.KindKeyRejected},
	}
	for _, tt := range tests {
		c := newTestClient(t, Options{}, func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodGet || r.URL.Path != "/models" {
				t.Errorf("%s %s, want GET /models", r.Method, r.URL.Path)
			}
			w.WriteHeader(tt.status)
			_, _ = io.WriteString(w, `{"data":[]}`)
		})
		err := c.CheckKey(t.Context())
		if tt.want == "" && err != nil || tt.want != "" && provider.KindOf(err) != tt.want {
			t.Errorf("CheckKey() with HTTP %d = %v, want %q", tt.status, err, tt.want)
		}
	}
}
