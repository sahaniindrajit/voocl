package provider

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

const (
	// retryDelay is the pause before the single retry.
	retryDelay = 400 * time.Millisecond
	// maxRetryAfter is the longest a Retry-After header is obeyed. Beyond it
	// the user is better off with an error and a Retry button.
	maxRetryAfter = 3 * time.Second
	// maxResponse bounds how much of a response is read.
	maxResponse = 8 << 20
)

// Client calls one provider's HTTP API.
type Client struct {
	Provider Name
	// HTTP is the app's shared client, so connections are reused.
	HTTP *http.Client
	// RetryDelay overrides the pause before a retry. Tests set it.
	RetryDelay time.Duration
}

// Do sends a request and decodes the JSON response into out. It retries once
// on network errors, 429 and 5xx. Everything, including the retry, has to
// finish within timeout. newRequest is called for every attempt, because a
// request body can only be read once.
func (c Client) Do(ctx context.Context, timeout time.Duration, newRequest func(context.Context) (*http.Request, error), out any) error {
	ctx, cancel := context.WithTimeoutCause(ctx, timeout, errTimeout)
	defer cancel()

	body, retryAfter, err := c.attempt(ctx, newRequest)
	if err != nil && retryAfter >= 0 {
		if waitErr := wait(ctx, retryAfter); waitErr != nil {
			return c.contextError(ctx, err)
		}
		body, _, err = c.attempt(ctx, newRequest)
	}
	if err != nil {
		return c.contextError(ctx, err)
	}
	if err := json.Unmarshal(body, out); err != nil {
		return &Error{Provider: c.Provider, Kind: KindOther, Err: errors.New("unreadable response")}
	}
	return nil
}

var errTimeout = errors.New("timed out")

// contextError prefers the reason ctx ended over err: the user canceling is
// not a provider error, and a timeout is a network problem.
func (c Client) contextError(ctx context.Context, err error) error {
	switch {
	case ctx.Err() == nil:
		return err
	case errors.Is(context.Cause(ctx), errTimeout):
		return &Error{Provider: c.Provider, Kind: KindNetwork, Err: errTimeout}
	default:
		return ctx.Err()
	}
}

// attempt sends one request. On failure, retryAfter is how long to wait
// before trying again, or negative when trying again is pointless.
func (c Client) attempt(ctx context.Context, newRequest func(context.Context) (*http.Request, error)) (body []byte, retryAfter time.Duration, err error) {
	req, err := newRequest(ctx)
	if err != nil {
		return nil, -1, fmt.Errorf("build %s request: %w", c.Provider, err)
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, c.delay(), &Error{Provider: c.Provider, Kind: KindNetwork, Err: withoutURL(err)}
	}
	defer resp.Body.Close()
	body, err = io.ReadAll(io.LimitReader(resp.Body, maxResponse))
	if err != nil {
		return nil, c.delay(), &Error{Provider: c.Provider, Kind: KindNetwork, Status: resp.StatusCode, Err: withoutURL(err)}
	}
	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		return body, -1, nil
	}
	e := &Error{Provider: c.Provider, Kind: kindOfStatus(resp.StatusCode), Status: resp.StatusCode, Code: errorCode(body)}
	return nil, c.retryAfter(e, resp.Header), e
}

func (c Client) delay() time.Duration {
	if c.RetryDelay > 0 {
		return c.RetryDelay
	}
	return retryDelay
}

// retryAfter decides whether and when to retry a failed response.
func (c Client) retryAfter(e *Error, h http.Header) time.Duration {
	retryable := e.Status == http.StatusTooManyRequests || e.Status >= http.StatusInternalServerError
	if !retryable || e.Code == codeNoQuota {
		return -1
	}
	seconds, err := strconv.ParseFloat(h.Get("Retry-After"), 64)
	if err != nil || seconds < 0 {
		return c.delay()
	}
	after := time.Duration(seconds * float64(time.Second))
	if after > maxRetryAfter {
		return -1
	}
	return max(after, c.delay())
}

// codeNoQuota is OpenAI's 429 code for an account without credit. Waiting
// doesn't help.
const codeNoQuota = "insufficient_quota"

// errorCode extracts the error code from OpenAI's and Anthropic's error
// bodies. The message is left out on purpose: it can quote the key or text.
func errorCode(body []byte) string {
	var b struct {
		Error struct {
			Type string `json:"type"`
			Code any    `json:"code"`
		} `json:"error"`
	}
	if json.Unmarshal(body, &b) != nil {
		return ""
	}
	if code, ok := b.Error.Code.(string); ok && code != "" {
		return code
	}
	return b.Error.Type
}

// withoutURL drops the URL that net/http adds to errors, to keep logs short.
func withoutURL(err error) error {
	if e, ok := errors.AsType[*url.Error](err); ok {
		return e.Err
	}
	return err
}

func wait(ctx context.Context, d time.Duration) error {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-t.C:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Warm opens a connection to baseURL ahead of time, so the first real request
// doesn't wait for DNS and TLS. Failures don't matter: the real request
// reports them.
func (c Client) Warm(ctx context.Context, baseURL string) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, baseURL, nil)
	if err != nil {
		return
	}
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return
	}
	_ = resp.Body.Close() // a HEAD response has no body
}

// NewHTTPClient returns the client shared by all providers. Idle connections
// are kept for a few minutes, so dictations in a row reuse them.
func NewHTTPClient() *http.Client {
	t := http.DefaultTransport.(*http.Transport).Clone() //nolint:forcetypeassert // documented to be a *Transport
	t.IdleConnTimeout = 3 * time.Minute
	t.TLSHandshakeTimeout = 10 * time.Second
	return &http.Client{Transport: t}
}
