package openai

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/sahaniindrajit/voocl/internal/provider"
)

// DefaultBaseURL is the OpenAI API.
const DefaultBaseURL = "https://api.openai.com/v1"

const keyCheckTimeout = 15 * time.Second

// Options configures a Client.
type Options struct {
	// APIKey is the user's key.
	APIKey string
	// TranscribeModel and CleanupModel are model IDs.
	TranscribeModel string
	CleanupModel    string
	// HTTP is the shared HTTP client.
	HTTP *http.Client
	// BaseURL overrides DefaultBaseURL.
	BaseURL string
}

// Client calls the OpenAI API with one key.
type Client struct {
	opts Options
	http provider.Client
}

// New returns a Client. It fails with provider.KindNoKey when the key is
// empty.
func New(opts Options) (*Client, error) {
	opts.APIKey = strings.TrimSpace(opts.APIKey)
	if opts.APIKey == "" {
		return nil, &provider.Error{Provider: provider.OpenAI, Kind: provider.KindNoKey}
	}
	if opts.HTTP == nil {
		return nil, errors.New("new openai client: HTTP client is required")
	}
	if opts.BaseURL == "" {
		opts.BaseURL = DefaultBaseURL
	}
	return &Client{opts: opts, http: provider.Client{Provider: provider.OpenAI, HTTP: opts.HTTP}}, nil
}

// Prepare opens a connection ahead of the first request.
func (c *Client) Prepare(ctx context.Context) { c.http.Warm(ctx, c.opts.BaseURL) }

// CheckKey makes a free API call to verify the key.
func (c *Client) CheckKey(ctx context.Context) error {
	var out struct{}
	return c.http.Do(ctx, keyCheckTimeout, func(ctx context.Context) (*http.Request, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.opts.BaseURL+"/models", nil)
		if err != nil {
			return nil, err
		}
		c.authorize(req)
		return req, nil
	}, &out)
}

func (c *Client) authorize(req *http.Request) {
	req.Header.Set("Authorization", "Bearer "+c.opts.APIKey)
}
