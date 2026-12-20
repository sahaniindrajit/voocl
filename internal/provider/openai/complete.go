package openai

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"github.com/sahaniindrajit/voocl/internal/provider"
)

type chatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type chatRequest struct {
	Model               string        `json:"model"`
	Messages            []chatMessage `json:"messages"`
	MaxCompletionTokens int           `json:"max_completion_tokens"`
	ReasoningEffort     string        `json:"reasoning_effort,omitempty"`
	// Store is always sent as false, so OpenAI doesn't keep the dictation in
	// the account's dashboard.
	Store bool `json:"store"`
}

type chatResponse struct {
	Choices []struct {
		FinishReason string `json:"finish_reason"`
		Message      struct {
			Content string `json:"content"`
			Refusal string `json:"refusal"`
		} `json:"message"`
	} `json:"choices"`
	Usage struct {
		PromptTokens     int `json:"prompt_tokens"`
		CompletionTokens int `json:"completion_tokens"`
	} `json:"usage"`
}

// Complete sends one request to the cleanup model.
func (c *Client) Complete(ctx context.Context, r provider.CompletionRequest) (provider.Completion, error) {
	body, err := json.Marshal(chatRequest{
		Model:               c.opts.CleanupModel,
		Messages:            []chatMessage{{"system", r.System}, {"user", r.User}},
		MaxCompletionTokens: r.MaxTokens,
		ReasoningEffort:     reasoningEffort(c.opts.CleanupModel),
	})
	if err != nil {
		return provider.Completion{}, fmt.Errorf("build cleanup request: %w", err)
	}
	var out chatResponse
	err = c.http.Do(ctx, r.Timeout, func(ctx context.Context) (*http.Request, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.opts.BaseURL+"/chat/completions", bytes.NewReader(body))
		if err != nil {
			return nil, err
		}
		req.Header.Set("Content-Type", "application/json")
		c.authorize(req)
		return req, nil
	}, &out)
	if err != nil {
		return provider.Completion{}, err
	}
	if len(out.Choices) == 0 {
		return provider.Completion{}, &provider.Error{Provider: provider.OpenAI, Kind: provider.KindOther, Code: "no_choices"}
	}
	choice := out.Choices[0]
	switch {
	case choice.Message.Refusal != "" || choice.FinishReason == "content_filter":
		return provider.Completion{}, &provider.Error{Provider: provider.OpenAI, Kind: provider.KindRefused}
	case choice.FinishReason == "length":
		return provider.Completion{}, &provider.Error{Provider: provider.OpenAI, Kind: provider.KindCutOff}
	}
	return provider.Completion{
		Text:         choice.Message.Content,
		Model:        c.opts.CleanupModel,
		InputTokens:  out.Usage.PromptTokens,
		OutputTokens: out.Usage.CompletionTokens,
	}, nil
}

// reasoningEffort turns reasoning off for models that support it. Cleanup
// doesn't need it and it would more than double the wait. Models before GPT-5
// reject the field.
func reasoningEffort(model string) string {
	if strings.HasPrefix(model, "gpt-4") || strings.HasPrefix(model, "gpt-3") {
		return ""
	}
	return "none"
}
