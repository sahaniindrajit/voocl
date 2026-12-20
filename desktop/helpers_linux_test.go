package desktop

import (
	"slices"
	"testing"
)

func TestParseStat(t *testing.T) {
	for stat, want := range map[string]process{
		"42 (voocl) S 1 42 42 0":         {"voocl", 1},
		"43 (WebKitNetworkPr) S 42 42 0": {networkHelper, 42},
		"44 (a (b) c) R 43 44":           {"a (b) c", 43},
	} {
		if got, ok := parseStat(stat); !ok || got != want {
			t.Errorf("parseStat(%q) = %+v, %t", stat, got, ok)
		}
	}
	for _, stat := range []string{"", "42 voocl S 1", "42 (voocl)", "42 (voocl) S x"} {
		if _, ok := parseStat(stat); ok {
			t.Errorf("parseStat(%q) works", stat)
		}
	}
}

func TestDescendants(t *testing.T) {
	procs := map[int]process{
		10: {"voocl", 1},
		11: {networkHelper, 10}, // a child
		12: {"bwrap", 10},
		13: {networkHelper, 12},     // in the sandbox
		14: {"WebKitWebProces", 12}, // another helper
		20: {"firefox", 1},
		21: {networkHelper, 20}, // someone else's
		30: {"loop", 31},
		31: {"loop", 30}, // a loop must not hang
	}
	got := descendants(procs, 10, networkHelper)
	slices.Sort(got)
	if !slices.Equal(got, []int{11, 13}) {
		t.Errorf("descendants() = %v", got)
	}
}
