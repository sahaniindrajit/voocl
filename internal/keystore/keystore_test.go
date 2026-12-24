package keystore

import (
	"errors"
	"runtime"
	"strings"
	"testing"

	"github.com/zalando/go-keyring"
)

// realKeyring is whether the tests use the system's keyring, under a
// separate name. Elsewhere they use an in-memory one: Linux CI has no Secret
// Service.
var realKeyring = runtime.GOOS == "windows" || runtime.GOOS == "darwin"

func testStore(t *testing.T) *Store {
	t.Helper()
	if !realKeyring {
		keyring.MockInit()
	}
	s := New("Voocl-test")
	t.Cleanup(func() {
		for _, a := range []Account{OpenAI, Anthropic} {
			if err := s.Delete(a); err != nil {
				t.Errorf("clean up: %v", err)
			}
		}
	})
	return s
}

func expectKey(t *testing.T, s *Store, a Account, want string) {
	t.Helper()
	if got, err := s.Get(a); err != nil || got != want {
		t.Errorf("Get(%s) = %q, %v, want %q", a, got, err, want)
	}
}

func TestStore(t *testing.T) {
	s := testStore(t)
	expectKey(t, s, OpenAI, "")
	if err := s.Set(OpenAI, "  sk-one\n"); err != nil {
		t.Fatalf("Set() = %v", err)
	}
	expectKey(t, s, OpenAI, "sk-one")
	expectKey(t, s, Anthropic, "")
	if err := s.Set(OpenAI, "sk-two"); err != nil {
		t.Fatalf("Set() again = %v", err)
	}
	expectKey(t, s, OpenAI, "sk-two")
	long := strings.Repeat("k", maxKeyLength)
	if err := s.Set(Anthropic, long); err != nil {
		t.Errorf("Set() of the longest key = %v", err)
	}
	expectKey(t, s, Anthropic, long)
	for range 2 {
		if err := s.Delete(OpenAI); err != nil {
			t.Errorf("Delete() = %v", err)
		}
	}
	expectKey(t, s, OpenAI, "")
}

func TestSetRejectsWhatIsNotAKey(t *testing.T) {
	s := testStore(t)
	for _, key := range []string{"", "   ", "two words", "line\nbreak", "ключ", strings.Repeat("k", maxKeyLength+1)} {
		if err := s.Set(OpenAI, key); !errors.Is(err, ErrInvalidKey) {
			t.Errorf("Set(%.20q) = %v, want ErrInvalidKey", key, err)
		}
	}
	expectKey(t, s, OpenAI, "")
}

func TestStoreReportsKeyringFailures(t *testing.T) {
	if realKeyring {
		t.Skip("uses the real keyring")
	}
	broken := errors.New("locked")
	keyring.MockInitWithError(broken)
	t.Cleanup(keyring.MockInit)
	s := New("x")
	if _, err := s.Get(OpenAI); !errors.Is(err, broken) || !errors.Is(err, ErrUnavailable) {
		t.Errorf("Get() = %v, want the keyring error", err)
	}
	if err := s.Set(OpenAI, "sk"); !errors.Is(err, broken) || !errors.Is(err, ErrUnavailable) {
		t.Errorf("Set() = %v, want the keyring error", err)
	}
	if err := s.Delete(OpenAI); !errors.Is(err, broken) || !errors.Is(err, ErrUnavailable) {
		t.Errorf("Delete() = %v, want the keyring error", err)
	}
}
