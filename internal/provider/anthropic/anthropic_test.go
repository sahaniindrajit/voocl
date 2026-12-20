package anthropic

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/provider"
)

const testKey = "sk-ant-test"

func newTestClient(t *testing.T, model string, h http.HandlerFunc) *Client {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Api-Key") != testKey || r.Header.Get("Anthropic-Version") != apiVersion {
			t.Errorf("headers = %v, want the key and API version", r.Header)
		}
		h(w, r)
	}))
	t.Cleanup(srv.Close)
	c, err := New(Options{APIKey: testKey, Model: model, HTTP: srv.Client(), BaseURL: srv.URL})
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func TestNewNeedsKey(t *testing.T) {
	if _, err := New(Options{HTTP: http.DefaultClient}); provider.KindOf(err) != provider.KindNoKey {
		t.Errorf("New() = %v, want KindNoKey", err)
	}
	if _, err := New(Options{APIKey: "k"}); err == nil {
		t.Error("New() without an HTTP client succeeded, want an error")
	}
}

func TestComplete(t *testing.T) {
	const ok = `{"stop_reason":"end_turn","content":[{"type":"thinking","thinking":""},{"type":"text","text":"Hi "},{"type":"text","text":"there."}],"usage":{"input_tokens":7,"output_tokens":2}}`
	tests := []struct {
		name  string
		model string
		reply string
		want  string
		kind  provider.Kind
	}{
		{"reply", "claude-haiku-5-5", ok, "Hi there.", ""},
		{"other model keeps its defaults", "claude-opus-5-5", ok, "Hi there.", ""},
		{"empty reply", "claude-haiku-5-5", `{"stop_reason":"end_turn","content":[],"usage":{"input_tokens":7,"output_tokens":2}}`, "", ""},
		{"refusal", "claude-haiku-5-5", `{"stop_reason":"refusal","stop_details":{"category":"cyber"},"content":[]}`, "", provider.KindRefused},
		{"cut off", "claude-haiku-5-5", `{"stop_reason":"max_tokens","content":[{"type":"text","text":"H"}]}`, "", provider.KindCutOff},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := newTestClient(t, tt.model, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/v1/messages" {
					t.Errorf("request to %s", r.URL.Path)
				}
				var got map[string]any
				if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
					t.Errorf("decode request: %v", err)
				}
				want := map[string]any{
					"model":      tt.model,
					"max_tokens": 99.0,
					"system":     "rules",
					"messages":   []any{map[string]any{"role": "user", "content": "text"}},
				}
				if tt.model == "claude-haiku-5-5" {
					want["thinking"] = map[string]any{"type": "disabled"}
					want["output_config"] = map[string]any{"effort": "low"}
				}
				if !reflect.DeepEqual(got, want) {
					t.Errorf("request = %v, want %v", got, want)
				}
				_, _ = io.WriteString(w, tt.reply)
			})
			got, err := c.Complete(t.Context(), provider.CompletionRequest{System: "rules", User: "text", MaxTokens: 99, Timeout: 10 * time.Second})
			if tt.kind != "" {
				if err == nil || provider.KindOf(err) != tt.kind {
					t.Errorf("Complete() = %v, want %s", err, tt.kind)
				}
				return
			}
			if want := (provider.Completion{Text: tt.want, Model: tt.model, InputTokens: 7, OutputTokens: 2}); err != nil || got != want {
				t.Errorf("Complete() = %+v, %v, want %+v", got, err, want)
			}
		})
	}
}

func TestCheckKey(t *testing.T) {
	for status, want := range map[int]provider.Kind{http.StatusOK: "", http.StatusUnauthorized: provider.KindKeyRejected} {
		c := newTestClient(t, "", func(w http.ResponseWriter, r *http.Request) {
			if r.Method != http.MethodGet || r.URL.Path != "/v1/models" {
				t.Errorf("%s %s, want GET /v1/models", r.Method, r.URL.Path)
			}
			w.WriteHeader(status)
			_, _ = io.WriteString(w, `{"data":[]}`)
		})
		err := c.CheckKey(t.Context())
		if want == "" && err != nil || want != "" && provider.KindOf(err) != want {
			t.Errorf("CheckKey() with HTTP %d = %v, want %q", status, err, want)
		}
	}
}
