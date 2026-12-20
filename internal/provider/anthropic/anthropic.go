package anthropic

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/sahaniindrajit/voocl/internal/provider"
)

// DefaultBaseURL is the Anthropic API.
const DefaultBaseURL = "https://api.anthropic.com"

const (
	apiVersion      = "2023-06-01"
	keyCheckTimeout = 15 * time.Second
)

// Options configures a Client.
type Options struct {
	// APIKey is the user's key.
	APIKey string
	// Model is the model ID used for cleanup.
	Model string
	// HTTP is the shared HTTP client.
	HTTP *http.Client
	// BaseURL overrides DefaultBaseURL.
	BaseURL string
}

// Client calls the Anthropic API with one key.
type Client struct {
	opts Options
	http provider.Client
}

// New returns a Client. It fails with provider.KindNoKey when the key is
// empty.
func New(opts Options) (*Client, error) {
	opts.APIKey = strings.TrimSpace(opts.APIKey)
	if opts.APIKey == "" {
		return nil, &provider.Error{Provider: provider.Anthropic, Kind: provider.KindNoKey}
	}
	if opts.HTTP == nil {
		return nil, errors.New("new anthropic client: HTTP client is required")
	}
	if opts.BaseURL == "" {
		opts.BaseURL = DefaultBaseURL
	}
	return &Client{opts: opts, http: provider.Client{Provider: provider.Anthropic, HTTP: opts.HTTP}}, nil
}

// Prepare opens a connection ahead of the first request.
func (c *Client) Prepare(ctx context.Context) { c.http.Warm(ctx, c.opts.BaseURL) }

// CheckKey makes a free API call to verify the key.
func (c *Client) CheckKey(ctx context.Context) error {
	var out struct{}
	return c.http.Do(ctx, keyCheckTimeout, func(ctx context.Context) (*http.Request, error) {
		return c.request(ctx, http.MethodGet, "/v1/models", nil)
	}, &out)
}

type message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type messagesRequest struct {
	Model        string            `json:"model"`
	MaxTokens    int               `json:"max_tokens"`
	System       string            `json:"system"`
	Messages     []message         `json:"messages"`
	Thinking     map[string]string `json:"thinking,omitempty"`
	OutputConfig map[string]string `json:"output_config,omitempty"`
}

type messagesResponse struct {
	StopReason  string `json:"stop_reason"`
	StopDetails struct {
		Category string `json:"category"`
	} `json:"stop_details"`
	Content []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"content"`
	Usage struct {
		InputTokens  int `json:"input_tokens"`
		OutputTokens int `json:"output_tokens"`
	} `json:"usage"`
}

// Complete sends one request to the model.
func (c *Client) Complete(ctx context.Context, r provider.CompletionRequest) (provider.Completion, error) {
	in := messagesRequest{
		Model:     c.opts.Model,
		MaxTokens: r.MaxTokens,
		System:    r.System,
		Messages:  []message{{"user", r.User}},
	}
	if canSkipThinking(c.opts.Model) {
		// Cleanup is simple editing and the user is waiting for it.
		in.Thinking = map[string]string{"type": "disabled"}
		in.OutputConfig = map[string]string{"effort": "low"}
	}
	body, err := json.Marshal(in)
	if err != nil {
		return provider.Completion{}, fmt.Errorf("build cleanup request: %w", err)
	}
	var out messagesResponse
	err = c.http.Do(ctx, r.Timeout, func(ctx context.Context) (*http.Request, error) {
		return c.request(ctx, http.MethodPost, "/v1/messages", body)
	}, &out)
	if err != nil {
		return provider.Completion{}, err
	}
	switch out.StopReason {
	case "refusal":
		return provider.Completion{}, &provider.Error{Provider: provider.Anthropic, Kind: provider.KindRefused, Code: out.StopDetails.Category}
	case "max_tokens":
		return provider.Completion{}, &provider.Error{Provider: provider.Anthropic, Kind: provider.KindCutOff}
	}
	var text strings.Builder
	for _, block := range out.Content {
		if block.Type == "text" {
			text.WriteString(block.Text)
		}
	}
	return provider.Completion{
		Text:         text.String(),
		Model:        c.opts.Model,
		InputTokens:  out.Usage.InputTokens,
		OutputTokens: out.Usage.OutputTokens,
	}, nil
}

// canSkipThinking reports whether the model takes thinking "disabled"
// together with low effort. Other models get their defaults, because some
// reject one or the other.
func canSkipThinking(model string) bool { return strings.HasPrefix(model, "claude-haiku-5") }

func (c *Client) request(ctx context.Context, method, path string, body []byte) (*http.Request, error) {
	req, err := http.NewRequestWithContext(ctx, method, c.opts.BaseURL+path, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Api-Key", c.opts.APIKey)
	req.Header.Set("Anthropic-Version", apiVersion)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	return req, nil
}
