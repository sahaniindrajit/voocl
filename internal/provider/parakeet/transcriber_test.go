package parakeet

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/sahaniindrajit/voocl/internal/audio"
	"github.com/sahaniindrajit/voocl/internal/clock"
	"github.com/sahaniindrajit/voocl/internal/provider"
)

type harness struct {
	*Transcriber
	clock  *clock.Fake
	starts atomic.Int32
}

func newTranscriber(t *testing.T, mode string) *harness {
	t.Helper()
	h := &harness{clock: clock.NewFake(time.Unix(0, 0))}
	tr, err := New(Options{
		Clock: h.clock,
		Command: func() (*exec.Cmd, error) {
			h.starts.Add(1)
			cmd := exec.Command(os.Args[0]) //nolint:noctx // stopped by Close
			cmd.Env = append(os.Environ(), helperMode+"="+mode)
			return cmd, nil
		},
	})
	if err != nil {
		t.Fatal(err)
	}
	h.Transcriber = tr
	t.Cleanup(tr.Close)
	return h
}

// transcribe returns the helper's process ID and the lengths of the pieces.
func (h *harness) transcribe(ctx context.Context, samples []int16) (pid string, lengths []int, err error) {
	tr, err := h.Transcribe(ctx, audio.Clip{Samples: samples, SampleRate: sampleRate}, provider.TranscribeOptions{})
	for _, text := range strings.Fields(tr.Text) {
		parts := strings.Split(text, ":")
		pid = parts[0]
		n, convErr := strconv.Atoi(parts[2])
		err = errors.Join(err, convErr)
		lengths = append(lengths, n)
	}
	return pid, lengths, err
}

func TestTranscribe(t *testing.T) {
	h := newTranscriber(t, "ok")
	h.Prepare(t.Context())
	if h.starts.Load() != 1 {
		t.Error("Prepare didn't start the helper")
	}
	samples := speech(30, 14)
	first, lengths, err := h.transcribe(t.Context(), samples)
	if err != nil || len(lengths) != 2 || lengths[0]+lengths[1] != len(samples) {
		t.Fatalf("got pieces %v, %v, want 2 with %d samples", lengths, err, len(samples))
	}
	second, _, err := h.transcribe(t.Context(), speech(1))
	if err != nil || second != first || h.starts.Load() != 1 {
		t.Errorf("second call used process %s after %s, %v, want the same", second, first, err)
	}
	silent := append(make([]int16, 19*sampleRate), speech(19)...)
	if _, lengths, err := h.transcribe(t.Context(), silent); err != nil || len(lengths) == 0 || lengths[0] == len(silent) {
		t.Errorf("half silent recording gave %v, %v", lengths, err)
	}
	if _, lengths, err := h.transcribe(t.Context(), make([]int16, sampleRate)); err != nil || len(lengths) != 0 {
		t.Errorf("silence was sent to the model: %v, %v", lengths, err)
	}
}

func TestUnloadsWhenIdle(t *testing.T) {
	h := newTranscriber(t, "ok")
	first, _, err := h.transcribe(t.Context(), speech(1))
	if err != nil {
		t.Fatal(err)
	}
	h.clock.Advance(idleUnload - time.Second)
	if pid, _, err := h.transcribe(t.Context(), speech(1)); err != nil || pid != first {
		t.Fatalf("process %s, %v, want %s still loaded", pid, err, first)
	}
	h.clock.Advance(idleUnload - time.Second) // counts from the last use
	if h.proc == nil {
		t.Error("unloaded too early")
	}
	h.clock.Advance(time.Second)
	if h.proc != nil {
		t.Error("still loaded after five idle minutes")
	}
	if pid, _, err := h.transcribe(t.Context(), speech(1)); err != nil || pid == first {
		t.Errorf("process %s, %v, want a new one", pid, err)
	}
	if err := h.Unload(t.Context()); err != nil || h.proc != nil {
		t.Errorf("Unload() = %v, process %v", err, h.proc)
	}
}

func TestHelperProblems(t *testing.T) {
	tests := []struct {
		mode       string
		wantOK     bool
		wantStarts int32
	}{
		{"crash-once@" + filepath.Join(t.TempDir(), "crashed"), true, 2},
		{"crash", false, 2},
		{"no-model", false, 1},
		{"garbage", false, 1},
	}
	for _, tt := range tests {
		name, _, _ := strings.Cut(tt.mode, "@")
		t.Run(name, func(t *testing.T) {
			h := newTranscriber(t, tt.mode)
			_, lengths, err := h.transcribe(t.Context(), speech(1))
			if (err == nil) != tt.wantOK || tt.wantOK && len(lengths) != 1 {
				t.Errorf("Transcribe() = %v, %v, want success: %v", lengths, err, tt.wantOK)
			}
			if got := h.starts.Load(); got != tt.wantStarts {
				t.Errorf("helper was started %d times, want %d", got, tt.wantStarts)
			}
			if !tt.wantOK && h.proc != nil {
				t.Error("the broken helper is still there")
			}
		})
	}
}

func TestCancelReturnsAtOnce(t *testing.T) {
	h := newTranscriber(t, "slow")
	h.Prepare(t.Context())
	ctx, cancel := context.WithTimeout(t.Context(), 50*time.Millisecond)
	defer cancel()
	started := time.Now()
	if _, _, err := h.transcribe(ctx, speech(30)); !errors.Is(err, context.DeadlineExceeded) {
		t.Errorf("Transcribe() = %v, want the context's error", err)
	}
	if took := time.Since(started); took > 250*time.Millisecond {
		t.Errorf("returned after %v, want right after canceling", took)
	}
	// The helper finishes the canceled piece, then does the next recording.
	if _, lengths, err := h.transcribe(t.Context(), speech(1)); err != nil || len(lengths) != 1 || lengths[0] != sampleRate {
		t.Errorf("next call gave %v, %v, want its own text", lengths, err)
	}
	if got := h.starts.Load(); got != 1 {
		t.Errorf("helper was started %d times, want 1", got)
	}
}

func TestHangingHelperIsStopped(t *testing.T) {
	h := newTranscriber(t, "hang")
	h.Prepare(t.Context())
	done := make(chan error, 1)
	go func() {
		_, _, err := h.transcribe(t.Context(), speech(1))
		done <- err
	}()
	for {
		select {
		case err := <-done:
			if err == nil {
				t.Error("Transcribe() = nil, want an error")
			}
			return
		case <-time.After(20 * time.Millisecond):
			h.clock.Advance(callLimit)
		case <-t.Context().Done():
			t.Fatal("still waiting")
		}
	}
}

func TestClose(t *testing.T) {
	h := newTranscriber(t, "hang")
	h.Prepare(t.Context())
	done := make(chan error, 1)
	go func() {
		_, _, err := h.transcribe(t.Context(), speech(1))
		done <- err
	}()
	time.Sleep(30 * time.Millisecond) // whether or not it has started by now
	h.Close()
	if err := <-done; err == nil {
		t.Error("Transcribe() = nil after Close")
	}
	if _, _, err := h.transcribe(t.Context(), speech(1)); !errors.Is(err, errClosed) {
		t.Errorf("Transcribe() = %v, want errClosed", err)
	}
	h.Close() // twice is fine
}

func TestStopWithUnreadOutput(t *testing.T) {
	h := newTranscriber(t, "ok")
	cmd, err := h.opts.Command()
	if err != nil {
		t.Fatal(err)
	}
	p, err := startProcess(cmd)
	if err != nil {
		t.Fatal(err)
	}
	time.Sleep(100 * time.Millisecond) // the ready message is waiting now
	done := make(chan struct{})
	go func() { p.kill(); close(done) }()
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		t.Fatal("kill hangs")
	}
}

// TestRealModel needs the model's files, so it's skipped by default. Set
// VOOCL_TEST_RUNTIME and VOOCL_TEST_MODEL to their folders and VOOCL_TEST_WAV
// to a 16 kHz recording of the sentence below.
func TestRealModel(t *testing.T) {
	runtimeDir, modelDir, wav := os.Getenv("VOOCL_TEST_RUNTIME"), os.Getenv("VOOCL_TEST_MODEL"), os.Getenv("VOOCL_TEST_WAV")
	if runtimeDir == "" || modelDir == "" || wav == "" {
		t.Skip("no model files")
	}
	lib, err := loadSherpa(runtimeDir)
	if err != nil {
		t.Fatal(err)
	}
	r, err := lib.newRecognizer(modelDir, 4)
	if err != nil {
		t.Fatal(err)
	}
	defer r.close()
	data, err := os.ReadFile(wav)
	if err != nil {
		t.Fatal(err)
	}
	samples := make([]float32, (len(data)-44)/2)
	for i := range samples {
		samples[i] = float32(int16(uint16(data[44+2*i])|uint16(data[45+2*i])<<8)) / 32768
	}
	text, err := r.transcribe(samples)
	if err != nil || !strings.Contains(text, "It is certainly very like the old portrait.") {
		t.Errorf("transcribe() = %q, %v", text, err)
	}
}
