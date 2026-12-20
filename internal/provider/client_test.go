package provider

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

type reply struct {
	status int
	header string // Retry-After
	body   string
	hang   bool // never answers
	drop   bool // closes the connection without answering
}

// serve answers requests with replies in order, repeating the last one.
func serve(t *testing.T, replies ...reply) (url string, calls *atomic.Int32) {
	t.Helper()
	calls = new(atomic.Int32)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := int(calls.Add(1)) - 1
		rep := replies[min(n, len(replies)-1)]
		_, _ = io.Copy(io.Discard, r.Body)
		switch {
		case rep.hang:
			<-r.Context().Done()
			return
		case rep.drop:
			panic(http.ErrAbortHandler)
		}
		if rep.header != "" {
			w.Header().Set("Retry-After", rep.header)
		}
		w.WriteHeader(rep.status)
		_, _ = io.WriteString(w, rep.body)
	}))
	t.Cleanup(srv.Close)
	return srv.URL, calls
}

func do(ctx context.Context, url string, timeout time.Duration) (string, error) {
	c := Client{Provider: OpenAI, HTTP: NewHTTPClient(), RetryDelay: time.Millisecond}
	defer c.HTTP.CloseIdleConnections()
	var out struct {
		Text string `json:"text"`
	}
	err := c.Do(ctx, timeout, func(ctx context.Context) (*http.Request, error) {
		return http.NewRequestWithContext(ctx, http.MethodPost, url, strings.NewReader("secret words"))
	}, &out)
	return out.Text, err
}

func TestClientDo(t *testing.T) {
	ok := reply{status: 200, body: `{"text":"hi"}`}
	tests := []struct {
		name      string
		replies   []reply
		wantText  string
		wantKind  Kind
		wantCode  string
		wantCalls int32
	}{
		{"success", []reply{ok}, "hi", "", "", 1},
		{"retries a server error", []reply{{status: 500}, ok}, "hi", "", "", 2},
		{"retries a rate limit", []reply{{status: 429}, ok}, "hi", "", "", 2},
		{"retries a dropped connection", []reply{{drop: true}, ok}, "hi", "", "", 2},
		{"obeys a short Retry-After", []reply{{status: 429, header: "0.01"}, ok}, "hi", "", "", 2},
		{"gives up on a long Retry-After", []reply{{status: 429, header: "60"}}, "", KindRateLimited, "", 1},
		{"retries only once", []reply{{status: 503}}, "", KindUnavailable, "", 2},
		{"network failure twice", []reply{{drop: true}}, "", KindNetwork, "", 2},
		{"rejected key", []reply{{status: 401, body: `{"error":{"message":"Incorrect key sk-abc","type":"invalid_request_error","code":"invalid_api_key"}}`}}, "", KindKeyRejected, "invalid_api_key", 1},
		{"no quota isn't retried", []reply{{status: 429, body: `{"error":{"type":"insufficient_quota","code":"insufficient_quota"}}`}}, "", KindRateLimited, "insufficient_quota", 1},
		{"anthropic error type", []reply{{status: 400, body: `{"type":"error","error":{"type":"invalid_request_error","message":"x"}}`}}, "", KindOther, "invalid_request_error", 1},
		{"unknown model", []reply{{status: 404, body: `{"error":{"code":"model_not_found"}}`}}, "", KindModel, "model_not_found", 1},
		{"numeric code", []reply{{status: 400, body: `{"error":{"code":7,"type":"bad"}}`}}, "", KindOther, "bad", 1},
		{"not JSON", []reply{{status: 200, body: "<html>"}}, "", KindOther, "", 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			url, calls := serve(t, tt.replies...)
			text, err := do(t.Context(), url, 10*time.Second)
			if calls.Load() != tt.wantCalls {
				t.Errorf("%d requests, want %d", calls.Load(), tt.wantCalls)
			}
			if tt.wantKind == "" {
				if err != nil || text != tt.wantText {
					t.Errorf("Do() = %q, %v, want %q", text, err, tt.wantText)
				}
				return
			}
			e, ok := errors.AsType[*Error](err)
			if !ok {
				t.Fatalf("Do() = %v, want a *provider.Error", err)
			}
			if e.Kind != tt.wantKind || e.Code != tt.wantCode {
				t.Errorf("error = %+v, want kind %s, code %q", e, tt.wantKind, tt.wantCode)
			}
			if strings.Contains(err.Error(), "sk-abc") || strings.Contains(err.Error(), "secret") {
				t.Errorf("error text leaks private data: %v", err)
			}
		})
	}
}

func TestClientTimeoutIsANetworkError(t *testing.T) {
	url, calls := serve(t, reply{hang: true})
	_, err := do(t.Context(), url, 50*time.Millisecond)
	if KindOf(err) != KindNetwork {
		t.Errorf("Do() = %v, want KindNetwork", err)
	}
	if calls.Load() != 1 {
		t.Errorf("%d requests, want 1: the retry must fit in the timeout", calls.Load())
	}
}

func TestClientCancelIsNotAProviderError(t *testing.T) {
	url, _ := serve(t, reply{hang: true})
	ctx, cancel := context.WithCancel(t.Context())
	time.AfterFunc(20*time.Millisecond, cancel)
	if _, err := do(ctx, url, 10*time.Second); !errors.Is(err, context.Canceled) {
		t.Errorf("Do() = %v, want context.Canceled", err)
	}
}

func TestKindOfWrappedError(t *testing.T) {
	err := fmt.Errorf("transcribe: %w", &Error{Provider: Anthropic, Kind: KindNoKey})
	if got := KindOf(err); got != KindNoKey {
		t.Errorf("KindOf() = %s, want %s", got, KindNoKey)
	}
	if got := KindOf(errors.New("x")); got != KindOther {
		t.Errorf("KindOf(other) = %s, want %s", got, KindOther)
	}
}

func TestWarmIgnoresFailures(t *testing.T) {
	url, calls := serve(t, reply{status: 404})
	c := Client{Provider: OpenAI, HTTP: NewHTTPClient()}
	defer c.HTTP.CloseIdleConnections()
	c.Warm(t.Context(), url)
	if calls.Load() != 1 {
		t.Errorf("%d requests, want 1", calls.Load())
	}
	c.Warm(t.Context(), "http://127.0.0.1:1")
	c.Warm(t.Context(), "://bad")
}
