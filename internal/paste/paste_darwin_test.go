package paste

import (
	"slices"
	"testing"
)

func realSystem(t *testing.T) *macSystem {
	t.Helper()
	sys, err := newSystem(t.Context(), Options{})
	if err != nil {
		t.Fatal(err)
	}
	return sys.(*macSystem)
}

func TestClipboardText(t *testing.T) {
	s := realSystem(t)
	before := s.sequence()
	for _, temporary := range []bool{false, true} {
		if err := s.setText(t.Context(), "héllo\nwörld", temporary); err != nil {
			t.Fatal(err)
		}
		if got, err := s.text(t.Context()); err != nil || got != "héllo\nwörld" {
			t.Errorf("text() = %q, %v", got, err)
		}
		types := itemTypes(0)
		hidden := slices.Contains(types, "org.nspasteboard.ConcealedType")
		if hidden != temporary {
			t.Errorf("temporary %t: types %v", temporary, types)
		}
	}
	if s.sequence() == before {
		t.Error("the sequence didn't change")
	}
}

func TestClipboardInvalidText(t *testing.T) {
	s := realSystem(t)
	if err := s.setText(t.Context(), "a\xffb", true); err != nil {
		t.Fatal(err)
	}
	if got, err := s.text(t.Context()); err != nil || got != "a\uFFFDb" {
		t.Errorf("text() = %q, %v, want the bad byte replaced", got, err)
	}
}

func TestClipboardSaveLimit(t *testing.T) {
	s := realSystem(t)
	if err := s.clipboard.restore([]pasteboardItem{{{"com.example.big", []byte("0123456789")}}}); err != nil {
		t.Fatal(err)
	}
	if _, _, err := itemData(0, "com.example.big", 9); err == nil {
		t.Error("itemData took more than its limit")
	}
	if data, ok, err := itemData(0, "com.example.big", 10); err != nil || !ok || string(data) != "0123456789" {
		t.Errorf("itemData() = %q, %t, %v", data, ok, err)
	}
	if _, ok, err := itemData(0, "com.example.none", 10); ok || err != nil {
		t.Errorf("itemData() of a missing type = %t, %v", ok, err)
	}
}

func TestClipboardSaveRestore(t *testing.T) {
	s := realSystem(t)
	want := []pasteboardItem{
		{{"public.html", []byte("<b>hi</b>")}, {"public.utf8-plain-text", []byte("hi")}},
		{{"public.png", []byte("\x89PNG not really")}, {"com.example.private", []byte{0, 1, 2}}},
	}
	if err := s.clipboard.restore(want); err != nil {
		t.Fatal(err)
	}
	saved, err := s.save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if err := s.setText(t.Context(), "dictated", true); err != nil {
		t.Fatal(err)
	}
	if err := s.restore(t.Context(), saved); err != nil {
		t.Fatal(err)
	}
	again, err := s.save(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if got := again.([]pasteboardItem); !itemsEqual(got, want) {
		t.Errorf("after restoring: %v, want %v", got, want)
	}
	if text, _ := s.text(t.Context()); text != "hi" {
		t.Errorf("text() = %q, want hi", text)
	}
}

func itemsEqual(a, b []pasteboardItem) bool {
	return slices.EqualFunc(a, b, func(x, y pasteboardItem) bool {
		return slices.EqualFunc(x, y, func(p, q typedData) bool { return p.kind == q.kind && string(p.data) == string(q.data) })
	})
}

func TestEmptyClipboard(t *testing.T) {
	s := realSystem(t)
	if err := s.clipboard.restore(nil); err != nil {
		t.Fatal(err)
	}
	if saved, err := s.save(t.Context()); err != nil || len(saved.([]pasteboardItem)) != 0 {
		t.Errorf("save() = %v, %v, want nothing", saved, err)
	}
	if text, err := s.text(t.Context()); text != "" || err != nil {
		t.Errorf("text() = %q, %v", text, err)
	}
}

func TestKeptTypes(t *testing.T) {
	tests := []struct {
		types, want []string
	}{
		{
			[]string{"public.utf8-plain-text", "public.utf16-external-plain-text", "NSStringPboardType", "dyn.ah62d4rv4gu8y"},
			[]string{"public.utf8-plain-text"},
		},
		{
			[]string{"public.tiff", "public.png", "NeXT TIFF v4.0 pasteboard type", "com.apple.notes.richtext"},
			[]string{"public.png", "com.apple.notes.richtext"},
		},
		{[]string{"public.tiff", "public.html", "public.html"}, []string{"public.tiff", "public.html"}},
		{[]string{"public.utf16-plain-text"}, []string{"public.utf16-plain-text"}},
	}
	for _, tt := range tests {
		if got := keptTypes(tt.types); !slices.Equal(got, tt.want) {
			t.Errorf("keptTypes(%v) = %v, want %v", tt.types, got, tt.want)
		}
	}
}
