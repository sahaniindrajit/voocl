package parakeet

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"os/exec"
	"sync"
)

// process is a running helper, seen from the app. Calls must not overlap,
// except for kill.
type process struct {
	cmd    *exec.Cmd
	stdin  io.WriteCloser
	output *io.PipeReader
	stdout *bufio.Reader // reads output
	exited sync.WaitGroup
}

// startProcess starts the helper. It loads the model right away; wait for it
// with ready.
func startProcess(cmd *exec.Cmd) (*process, error) {
	hideWindow(cmd)
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, fmt.Errorf("start speech worker: %w", err)
	}
	// Not StdoutPipe: Wait would close it while it's being read.
	read, write := io.Pipe()
	cmd.Stdout = write
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("start speech worker: %w", err)
	}
	p := &process{cmd: cmd, stdin: stdin, output: read, stdout: bufio.NewReader(read)}
	p.exited.Go(func() {
		err := cmd.Wait()
		if err == nil {
			err = errors.New("it ended")
		}
		// Makes pending and later reads fail. This never returns an error.
		_ = write.CloseWithError(fmt.Errorf("speech worker stopped: %w", err))
	})
	return p, nil
}

// ready waits until the model is loaded.
func (p *process) ready() error {
	kind, text, err := readMessage(p.stdout)
	switch {
	case err != nil:
		return err
	case kind == msgError:
		return fmt.Errorf("speech worker: %s", text)
	case kind != msgReady:
		return errBadMessage
	}
	return nil
}

// transcribe returns the text of a piece of at most maxPiece samples.
func (p *process) transcribe(piece []int16) (string, error) {
	if err := writeAudio(p.stdin, piece); err != nil {
		return "", fmt.Errorf("send audio to speech worker: %w", err)
	}
	kind, text, err := readMessage(p.stdout)
	switch {
	case err != nil:
		return "", err
	case kind == msgError:
		return "", fmt.Errorf("speech worker: %s", text)
	case kind != msgText:
		return "", errBadMessage
	}
	return text, nil
}

// kill ends the helper at once. It's safe to call at any time, also if the
// helper has ended already, which is the only way Kill fails.
func (p *process) kill() {
	_ = p.cmd.Process.Kill()
	// Wait doesn't return while output is left that nobody reads. Closing
	// drops it, and never fails.
	_ = p.output.Close()
	p.exited.Wait()
}
