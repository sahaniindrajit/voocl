package logging

import (
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestNew(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "logs")
	for range 2 { // the second run adds to the first one's file
		log, closeLog, err := New(dir, slog.LevelInfo)
		if err != nil {
			t.Fatal(err)
		}
		log.Info("started", "version", "1")
		log.Debug("details")
		if err := closeLog(); err != nil {
			t.Fatal(err)
		}
		log.Info("after closing") // must not crash
	}
	data, err := os.ReadFile(filepath.Join(dir, fileName))
	if err != nil {
		t.Fatal(err)
	}
	if got := string(data); strings.Count(got, "started") != 2 || strings.Contains(got, "details") || strings.Contains(got, "after") {
		t.Errorf("log = %q", got)
	}
}

func TestStartsOverWhenFull(t *testing.T) {
	dir := t.TempDir()
	f, err := openFile(dir, 100)
	if err != nil {
		t.Fatal(err)
	}
	for _, c := range "abcde" {
		if _, err := f.Write([]byte(strings.Repeat(string(c), 40))); err != nil {
			t.Fatal(err)
		}
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]string{fileName: "e", fileName + ".old": "cd"} {
		data, err := os.ReadFile(filepath.Join(dir, name))
		if err != nil {
			t.Fatal(err)
		}
		for _, c := range want {
			if strings.Count(string(data), string(c)) != 40 {
				t.Errorf("%s = %q, want %s", name, data, want)
			}
		}
		if len(data) != 40*len(want) {
			t.Errorf("%s has %d bytes, want %d", name, len(data), 40*len(want))
		}
	}
}
