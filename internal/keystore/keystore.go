package keystore

import (
	"errors"
	"fmt"
	"strings"

	"github.com/zalando/go-keyring"
)

// Account names a stored key.
type Account string

// Accounts for each provider.
const (
	OpenAI    Account = "openai"
	Anthropic Account = "anthropic"
)

// Service is the name keys are stored under.
const Service = "Voocl"

// maxKeyLength rejects text that can't be an API key, such as a pasted file.
const maxKeyLength = 1024

// ErrInvalidKey is returned when saving something that can't be an API key.
var ErrInvalidKey = errors.New("not an API key")

// Store reads and writes API keys.
type Store struct {
	service string
}

// New returns a Store for the given service name, normally Service.
func New(service string) *Store { return &Store{service: service} }

// Get returns a key, or "" if none is saved.
func (s *Store) Get(a Account) (string, error) {
	key, err := keyring.Get(s.service, string(a))
	if errors.Is(err, keyring.ErrNotFound) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("read %s key: %w", a, err)
	}
	return key, nil
}

// Set saves a key, replacing the old one.
func (s *Store) Set(a Account, key string) error {
	key = strings.TrimSpace(key)
	if key == "" || len(key) > maxKeyLength || strings.ContainsFunc(key, notKeyRune) {
		return ErrInvalidKey
	}
	if err := keyring.Set(s.service, string(a), key); err != nil {
		return fmt.Errorf("save %s key: %w", a, err)
	}
	return nil
}

// Delete removes a key. Removing a key that isn't there is fine.
func (s *Store) Delete(a Account) error {
	if err := keyring.Delete(s.service, string(a)); err != nil && !errors.Is(err, keyring.ErrNotFound) {
		return fmt.Errorf("delete %s key: %w", a, err)
	}
	return nil
}

// notKeyRune reports runes that can't be part of a key. They would also break
// the HTTP header the key is sent in.
func notKeyRune(r rune) bool { return r <= ' ' || r > '~' }
