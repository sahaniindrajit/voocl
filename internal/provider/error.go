package provider

import (
	"errors"
	"fmt"
	"net/http"
)

// Name identifies a cloud provider in errors and messages.
type Name string

// Cloud providers.
const (
	OpenAI    Name = "OpenAI"
	Anthropic Name = "Anthropic"
)

// Kind groups errors by what the user can do about them.
type Kind string

// Error kinds.
const (
	// KindOther is an error the user can't fix, such as a bad response.
	KindOther Kind = "other"
	// KindNoKey means no API key is saved.
	KindNoKey Kind = "no-key"
	// KindKeyRejected means the provider refused the API key.
	KindKeyRejected Kind = "key-rejected"
	// KindRateLimited means a rate limit or the account's quota was reached.
	KindRateLimited Kind = "rate-limited"
	// KindNetwork means the provider couldn't be reached in time.
	KindNetwork Kind = "network"
	// KindUnavailable means the provider had a problem on its side.
	KindUnavailable Kind = "unavailable"
	// KindModel means the configured model doesn't exist or the account
	// can't use it.
	KindModel Kind = "model"
	// KindRefused means the model declined to process the text.
	KindRefused Kind = "refused"
	// KindCutOff means the reply was longer than allowed and is incomplete.
	KindCutOff Kind = "cut-off"
)

// Error is a failed provider call. It never contains audio, text, keys or
// the provider's own message, which could quote them.
type Error struct {
	Provider Name
	Kind     Kind
	// Status is the HTTP status code, or 0 without a response.
	Status int
	// Code is the provider's machine-readable error code, if any.
	Code string
	// Err is the underlying cause, if any.
	Err error
}

// Error describes the failure for logs.
func (e *Error) Error() string {
	s := fmt.Sprintf("%s: %s", e.Provider, e.Kind)
	if e.Status != 0 {
		s += fmt.Sprintf(" (HTTP %d", e.Status)
		if e.Code != "" {
			s += ", " + e.Code
		}
		s += ")"
	}
	if e.Err != nil {
		s += ": " + e.Err.Error()
	}
	return s
}

// Unwrap returns the underlying cause.
func (e *Error) Unwrap() error { return e.Err }

// KindOf returns the kind of a provider error, or KindOther for other errors.
func KindOf(err error) Kind {
	if e, ok := errors.AsType[*Error](err); ok {
		return e.Kind
	}
	return KindOther
}

// kindOfStatus maps an HTTP status to a Kind.
func kindOfStatus(status int) Kind {
	switch {
	case status == http.StatusUnauthorized, status == http.StatusForbidden:
		return KindKeyRejected
	case status == http.StatusPaymentRequired, status == http.StatusTooManyRequests:
		return KindRateLimited
	case status == http.StatusNotFound:
		return KindModel
	case status == http.StatusRequestTimeout, status >= http.StatusInternalServerError:
		return KindUnavailable
	default:
		return KindOther
	}
}
