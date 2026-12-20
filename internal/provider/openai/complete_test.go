package openai

import (
	"encoding/json"
	"io"
	"net/http"
	"reflect"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/provider"
)

func TestComplete(t *testing.T) {
	tests := []struct {
		name  string
		model string
		reply string
		want  string
		kind  provider.Kind
	}{
		{"reply", "gpt-6-luna", `{"choices":[{"finish_reason":"stop","message":{"content":"Hi."}}],"usage":{"prompt_tokens":7,"completion_tokens":2}}`, "Hi.", ""},
		{"older model", "gpt-4.1-mini", `{"choices":[{"finish_reason":"stop","message":{"content":"Hi."}}],"usage":{"prompt_tokens":7,"completion_tokens":2}}`, "Hi.", ""},
		{"refusal", "gpt-6-luna", `{"choices":[{"finish_reason":"stop","message":{"refusal":"no"}}]}`, "", provider.KindRefused},
		{"content filter", "gpt-6-luna", `{"choices":[{"finish_reason":"content_filter","message":{"content":"H"}}]}`, "", provider.KindRefused},
		{"cut off", "gpt-6-luna", `{"choices":[{"finish_reason":"length","message":{"content":"H"}}]}`, "", provider.KindCutOff},
		{"no choices", "gpt-6-luna", `{"choices":[]}`, "", provider.KindOther},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			c := newTestClient(t, Options{CleanupModel: tt.model}, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/chat/completions" || r.Header.Get("Authorization") != "Bearer "+testKey {
					t.Errorf("request to %s with %q", r.URL.Path, r.Header.Get("Authorization"))
				}
				var got map[string]any
				if err := json.NewDecoder(r.Body).Decode(&got); err != nil {
					t.Errorf("decode request: %v", err)
				}
				want := map[string]any{
					"model":                 tt.model,
					"max_completion_tokens": 99.0,
					"store":                 false,
					"messages": []any{
						map[string]any{"role": "system", "content": "rules"},
						map[string]any{"role": "user", "content": "text"},
					},
				}
				if tt.model == "gpt-6-luna" {
					want["reasoning_effort"] = "none"
				}
				if !reflect.DeepEqual(got, want) {
					t.Errorf("request = %v, want %v", got, want)
				}
				_, _ = io.WriteString(w, tt.reply)
			})
			got, err := c.Complete(t.Context(), provider.CompletionRequest{System: "rules", User: "text", MaxTokens: 99, Timeout: 10 * time.Second})
			if tt.kind != "" {
				if provider.KindOf(err) != tt.kind || err == nil {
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
