package parakeet

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"runtime"
)

// WorkerArg is the first argument that makes main run the helper process
// instead of the app.
const WorkerArg = "speech-worker"

// WorkerCommand returns the command that starts the helper process from the
// running executable.
func WorkerCommand(runtimeDir, modelDir string) (*exec.Cmd, error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, fmt.Errorf("find own executable: %w", err)
	}
	return exec.Command(exe, WorkerArg, runtimeDir, modelDir), nil //nolint:gosec,noctx // our own executable; it outlives any single call and is stopped by Transcriber
}

// RunWorker is the helper process. args are the arguments after WorkerArg. It
// returns when the app closes stdin, which also happens if the app crashes.
func RunWorker(args []string, stdin io.Reader, stdout io.Writer) error {
	if len(args) != 2 {
		return errors.New("speech worker: want the runtime and model folders")
	}
	return serve(stdin, stdout, func() (engine, error) {
		lib, err := loadSherpa(args[0])
		if err != nil {
			return nil, err
		}
		return lib.newRecognizer(args[1], threads(runtime.NumCPU()))
	})
}

// threads leaves room for the app the user is dictating into. More than 8 make
// no difference.
func threads(cpus int) int { return min(max((cpus+1)/2, 2), 8) }

// engine turns audio into text. *recognizer is the real one.
type engine interface {
	transcribe(samples []float32) (string, error)
}

func serve(in io.Reader, out io.Writer, load func() (engine, error)) error {
	e, err := load()
	if err != nil {
		return errors.Join(err, writeMessage(out, msgError, err.Error()))
	}
	if err := writeMessage(out, msgReady, ""); err != nil {
		return fmt.Errorf("report ready: %w", err)
	}
	r := bufio.NewReader(in)
	for {
		samples, err := readAudio(r)
		if errors.Is(err, io.EOF) {
			return nil
		}
		if err != nil {
			return err
		}
		kind := msgText
		text, err := e.transcribe(samples)
		if err != nil {
			kind, text = msgError, err.Error()
		}
		if err := writeMessage(out, kind, text); err != nil {
			return fmt.Errorf("send text: %w", err)
		}
	}
}
