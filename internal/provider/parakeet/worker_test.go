package parakeet

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"os"
	"strings"
	"testing"
	"time"
)

// The tests start this test binary as the helper process. The variable says
// how it should behave.
const helperMode = "VOOCL_TEST_HELPER"

func TestMain(m *testing.M) {
	if mode := os.Getenv(helperMode); mode != "" {
		if err := fakeWorker(mode); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	os.Exit(m.Run())
}

// fakeEngine returns its process ID, the number of the request and the number
// of samples as "text".
type fakeEngine struct {
	requests int
	before   func(request int)
}

func (f *fakeEngine) transcribe(samples []float32) (string, error) {
	f.requests++
	if f.before != nil {
		f.before(f.requests)
	}
	if len(samples) == 1 {
		return "", errors.New("too short")
	}
	return fmt.Sprintf(" %d:%d:%d ", os.Getpid(), f.requests, len(samples)), nil
}

func fakeWorker(mode string) error {
	mode, marker, _ := strings.Cut(mode, "@")
	e := &fakeEngine{}
	load := func() (engine, error) { return e, nil }
	switch mode {
	case "ok":
	case "no-model":
		load = func() (engine, error) { return nil, errors.New("no model") }
	case "crash":
		e.before = func(int) { os.Exit(3) }
	case "crash-once":
		e.before = func(int) {
			if _, err := os.Stat(marker); err != nil {
				_ = os.WriteFile(marker, nil, 0o600) // if this fails, the test does too
				os.Exit(3)
			}
		}
	case "slow":
		e.before = func(int) { time.Sleep(300 * time.Millisecond) }
	case "hang":
		e.before = func(int) { select {} }
	case "garbage":
		_, err := io.WriteString(os.Stdout, "this is not a message, but long enough to look like one")
		return errors.Join(err, serve(os.Stdin, io.Discard, load))
	default:
		return fmt.Errorf("unknown mode %q", mode)
	}
	return serve(os.Stdin, os.Stdout, load)
}

func TestServe(t *testing.T) {
	var in, out bytes.Buffer
	for _, samples := range [][]int16{{1, 2, 3}, {1}, {}} {
		if err := writeAudio(&in, samples); err != nil {
			t.Fatal(err)
		}
	}
	if err := serve(&in, &out, func() (engine, error) { return &fakeEngine{}, nil }); err != nil {
		t.Fatalf("serve() = %v, want nil after the app closed the connection", err)
	}
	want := []struct {
		kind byte
		text string
	}{
		{msgReady, ""},
		{msgText, fmt.Sprintf(" %d:1:3 ", os.Getpid())},
		{msgError, "too short"}, // and the next one still works
		{msgText, fmt.Sprintf(" %d:3:0 ", os.Getpid())},
	}
	for i, w := range want {
		kind, text, err := readMessage(&out)
		if err != nil || kind != w.kind || text != w.text {
			t.Errorf("message %d = %c %q, %v, want %c %q", i, kind, text, err, w.kind, w.text)
		}
	}
}

func TestServeErrors(t *testing.T) {
	boom := errors.New("boom")
	var out bytes.Buffer
	if err := serve(&bytes.Buffer{}, &out, func() (engine, error) { return nil, boom }); !errors.Is(err, boom) {
		t.Errorf("serve() without model = %v, want the error", err)
	}
	if kind, text, err := readMessage(&out); kind != msgError || text != "boom" || err != nil {
		t.Errorf("reported %c %q, %v, want the error", kind, text, err)
	}
	for name, in := range map[string]string{
		"cut off in the samples": "\x02\x00\x00\x00ab",
		"too many samples":       "\xff\xff\xff\xff",
	} {
		if err := serve(strings.NewReader(in), io.Discard, func() (engine, error) { return &fakeEngine{}, nil }); err == nil {
			t.Errorf("%s: serve() = nil, want an error", name)
		}
	}
}

func TestAudioKeepsItsLevels(t *testing.T) {
	var buf bytes.Buffer
	if err := writeAudio(&buf, []int16{0, 16384, -16384, 32767, -32768}); err != nil {
		t.Fatal(err)
	}
	got, err := readAudio(&buf)
	if err != nil {
		t.Fatal(err)
	}
	for i, want := range []float32{0, 0.5, -0.5, 32767.0 / 32768, -1} {
		if got[i] != want {
			t.Errorf("sample %d = %v, want %v", i, got[i], want)
		}
	}
}

func TestThreads(t *testing.T) {
	for cpus, want := range map[int]int{1: 2, 4: 2, 6: 3, 8: 4, 12: 6, 32: 8} {
		if got := threads(cpus); got != want {
			t.Errorf("threads(%d) = %d, want %d", cpus, got, want)
		}
	}
}

func TestRunWorkerWithoutRuntime(t *testing.T) {
	if err := RunWorker([]string{t.TempDir(), t.TempDir()}, &bytes.Buffer{}, io.Discard); err == nil {
		t.Error("RunWorker() = nil without any files")
	}
	if err := RunWorker(nil, &bytes.Buffer{}, io.Discard); err == nil {
		t.Error("RunWorker() = nil without arguments")
	}
}
