package history

import (
	"bytes"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/database"
	"github.com/sahaniindrajit/voocl/internal/settings"
	"github.com/sahaniindrajit/voocl/internal/usage"
)

var start = time.Date(2026, 1, 1, 9, 0, 0, 0, time.UTC)

func testStore(t *testing.T) (s *Store, c *clock.Fake, path string) {
	t.Helper()
	path = filepath.Join(t.TempDir(), "test.db")
	db, err := database.Open(t.Context(), path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := db.Close(); err != nil {
			t.Error(err)
		}
	})
	c = clock.NewFake(start)
	return NewStore(db, c), c, path
}

func add(t *testing.T, s *Store, text string) Entry {
	t.Helper()
	e, err := s.Add(t.Context(), Entry{Final: text, Raw: text})
	if err != nil {
		t.Fatal(err)
	}
	return e
}

func texts(t *testing.T, s *Store, q Query) string {
	t.Helper()
	entries, err := s.List(t.Context(), q)
	if err != nil {
		t.Fatalf("List(%+v) = %v", q, err)
	}
	var out []string
	for _, e := range entries {
		out = append(out, e.Final)
	}
	return strings.Join(out, "|")
}

func TestAddAndGet(t *testing.T) {
	s, _, _ := testStore(t)
	in := Entry{
		Final: "Let's meet at 4.", Raw: "um let's meet at 3 no 4", Mode: settings.ModeOpenAI, Style: settings.StyleClean,
		TranscribeModel: "gpt-transcribe", CleanupModel: "gpt-6-luna", Audio: 90 * time.Second,
		InputTokens: 400, OutputTokens: 8, Latency: 850 * time.Millisecond,
	}
	saved, err := s.Add(t.Context(), in)
	if err != nil {
		t.Fatal(err)
	}
	if saved.Words != 4 || math.Abs(saved.CostUSD-(0.00675+0.00004+0.000004)) > 1e-9 {
		t.Errorf("words = %d, cost = %v", saved.Words, saved.CostUSD)
	}
	got, ok, err := s.Get(t.Context(), saved.ID)
	if err != nil || !ok {
		t.Fatalf("Get() = %v, %v", ok, err)
	}
	if !got.CreatedAt.Equal(start) {
		t.Errorf("CreatedAt = %v, want %v", got.CreatedAt, start)
	}
	got.CreatedAt = saved.CreatedAt
	if got != saved {
		t.Errorf("Get() = %+v, want %+v", got, saved)
	}
	if _, ok, err := s.Get(t.Context(), 999); ok || err != nil {
		t.Errorf("Get(unknown) = %v, %v, want not found", ok, err)
	}
	sum, err := usage.NewStore(s.db, s.clock).Summary(t.Context())
	if err != nil || sum.AllTime.Dictations != 1 || sum.AllTime.Words != 4 || sum.AllTime.Audio != 90*time.Second {
		t.Errorf("usage = %+v, %v", sum.AllTime, err)
	}
}

func TestList(t *testing.T) {
	s, _, _ := testStore(t)
	var ids []int64
	for _, text := range []string{"first note", "100% sure", "Second NOTE", "snake_case", "snakeXcase"} {
		ids = append(ids, add(t, s, text).ID)
	}
	tests := []struct {
		name string
		q    Query
		want string
	}{
		{"newest first", Query{Limit: 2}, "snakeXcase|snake_case"},
		{"next page", Query{Limit: 2, Before: ids[3]}, "Second NOTE|100% sure"},
		{"search ignores case", Query{Limit: 10, Search: " note "}, "Second NOTE|first note"},
		{"percent is a plain character", Query{Limit: 10, Search: "0%"}, "100% sure"},
		{"underscore is a plain character", Query{Limit: 10, Search: "e_c"}, "snake_case"},
		{"search with paging", Query{Limit: 10, Search: "note", Before: ids[2]}, "first note"},
		{"no match", Query{Limit: 10, Search: "x'; DROP TABLE dictations"}, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := texts(t, s, tt.q); got != tt.want {
				t.Errorf("List() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestExpireKeepsUsage(t *testing.T) {
	s, c, _ := testStore(t)
	add(t, s, "old")
	c.Advance(29 * 24 * time.Hour)
	add(t, s, "recent")
	if n, err := s.Expire(t.Context(), 30); err != nil || n != 0 {
		t.Errorf("Expire() after 29 days = %d, %v, want nothing removed", n, err)
	}
	c.Advance(25 * time.Hour)
	if n, err := s.Expire(t.Context(), 30); err != nil || n != 1 {
		t.Errorf("Expire() after 30 days = %d, %v, want 1 removed", n, err)
	}
	if got := texts(t, s, Query{Limit: 10}); got != "recent" {
		t.Errorf("left = %q, want recent", got)
	}
	sum, err := usage.NewStore(s.db, s.clock).Summary(t.Context())
	if err != nil || sum.AllTime.Dictations != 2 {
		t.Errorf("all time = %+v, %v, want both dictations", sum.AllTime, err)
	}
}

func TestDeleteAndClearLeaveNoText(t *testing.T) {
	s, _, path := testStore(t)
	one := add(t, s, "confidential-one")
	add(t, s, "confidential-two")
	if err := s.Delete(t.Context(), one.ID); err != nil {
		t.Fatal(err)
	}
	if got := texts(t, s, Query{Limit: 10}); got != "confidential-two" {
		t.Errorf("after Delete: %q", got)
	}
	if err := s.Clear(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got := texts(t, s, Query{Limit: 10}); got != "" {
		t.Errorf("after Clear: %q", got)
	}
	files, err := filepath.Glob(path + "*")
	if err != nil || len(files) == 0 {
		t.Fatalf("no database files: %v", err)
	}
	for _, f := range files {
		data, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if bytes.Contains(data, []byte("confidential")) {
			t.Errorf("%s still contains deleted text", filepath.Base(f))
		}
	}
}

func TestEditsCountSpokenWords(t *testing.T) {
	s, _, _ := testStore(t)
	e, err := s.Add(t.Context(), Entry{Raw: "make it shorter", Final: strings.Repeat("word ", 50), Style: settings.StyleEdit})
	if err != nil || e.Words != 3 {
		t.Errorf("Add() counts %d words, %v, want the 3 spoken ones", e.Words, err)
	}
}
