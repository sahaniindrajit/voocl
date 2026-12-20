package textrules

import (
	"errors"
	"path/filepath"
	"slices"
	"testing"

	"github.com/sahaniindrajit/voocl/internal/database"
)

func testStore(t *testing.T) *Store {
	t.Helper()
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Error(err)
		}
	})
	return NewStore(db)
}

func TestStoreWords(t *testing.T) {
	s, ctx := testStore(t), t.Context()
	zed, err := s.SaveWord(ctx, Word{Word: "  Zed ", SoundsLike: "said"})
	if err != nil || zed.ID == 0 || zed.Word != "Zed" {
		t.Fatalf("SaveWord() = %+v, %v", zed, err)
	}
	if _, err := s.SaveWord(ctx, Word{Word: "apple"}); err != nil {
		t.Fatal(err)
	}
	if _, err := s.SaveWord(ctx, Word{Word: "ZED"}); !errors.Is(err, ErrDuplicate) {
		t.Errorf("saving a duplicate = %v, want ErrDuplicate", err)
	}
	if _, err := s.SaveWord(ctx, Word{Word: " ?! "}); !errors.Is(err, ErrEmpty) {
		t.Errorf("saving no word = %v, want ErrEmpty", err)
	}
	zed.Word = "ZED" // changing only the case of itself is no duplicate
	if _, err := s.SaveWord(ctx, zed); err != nil {
		t.Errorf("changing a word = %v", err)
	}
	_, dictionary, err := s.Rules(ctx)
	if err != nil || !slices.Equal(dictionary, []string{"apple", "ZED"}) {
		t.Errorf("dictionary = %q, %v", dictionary, err)
	}
	if err := s.DeleteWord(ctx, zed.ID); err != nil {
		t.Fatal(err)
	}
	if words, err := s.Words(ctx); err != nil || len(words) != 1 {
		t.Errorf("after deleting: %v, %v", words, err)
	}
}

func TestStoreSnippets(t *testing.T) {
	s, ctx := testStore(t), t.Context()
	n, err := s.SaveSnippet(ctx, Snippet{Trigger: "my  address", Replacement: "1 Main St\nTown "})
	if err != nil || n.Trigger != "my address" || n.Replacement != "1 Main St\nTown " {
		t.Fatalf("SaveSnippet() = %+v, %v, want the replacement untouched", n, err)
	}
	tests := []struct {
		name string
		in   Snippet
		want error
	}{
		{"duplicate", Snippet{Trigger: "My Address", Replacement: "x"}, ErrDuplicate},
		{"no trigger", Snippet{Replacement: "x"}, ErrEmpty},
		{"no replacement", Snippet{Trigger: "x", Replacement: " \n"}, ErrNoText},
	}
	for _, tt := range tests {
		if _, err := s.SaveSnippet(ctx, tt.in); !errors.Is(err, tt.want) {
			t.Errorf("%s: %v, want %v", tt.name, err, tt.want)
		}
	}
	rules, _, err := s.Rules(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if got := rules.Apply("Send it to my address."); got != "Send it to 1 Main St\nTown ." {
		t.Errorf("Apply() = %q", got)
	}
	if err := s.DeleteSnippet(ctx, n.ID); err != nil {
		t.Fatal(err)
	}
	if list, err := s.Snippets(ctx); err != nil || len(list) != 0 {
		t.Errorf("after deleting: %v, %v", list, err)
	}
}
