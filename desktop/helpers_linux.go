package desktop

import (
	"errors"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
)

// networkHelper is how the process of WebKit that loads pages is named, cut to
// the 15 characters the system keeps.
const networkHelper = "WebKitNetworkPr"

// endNetworkHelper ends WebKit's network process, which stays after the window
// has closed. WebKit starts a new one with the next window.
func endNetworkHelper() error {
	var errs []error
	for _, pid := range descendants(readProcesses(), os.Getpid(), networkHelper) {
		if err := syscall.Kill(pid, syscall.SIGTERM); err != nil {
			errs = append(errs, err)
		}
	}
	return errors.Join(errs...)
}

// process is a running process: its name and parent.
type process struct {
	name   string
	parent int
}

func readProcesses() map[int]process {
	procs := map[int]process{}
	stats, _ := filepath.Glob("/proc/[0-9]*/stat") // the pattern is valid
	for _, path := range stats {
		data, err := os.ReadFile(path) //nolint:gosec // a path from the pattern above
		if err != nil {
			continue // it has ended
		}
		pid, _ := strconv.Atoi(filepath.Base(filepath.Dir(path))) // the pattern makes it a number
		if p, ok := parseStat(string(data)); ok {
			procs[pid] = p
		}
	}
	return procs
}

// parseStat reads a process's name and parent from /proc/<pid>/stat:
// "123 (name) S 1 …". The name may contain spaces and parentheses.
func parseStat(stat string) (process, bool) {
	open, closing := strings.IndexByte(stat, '('), strings.LastIndexByte(stat, ')')
	if open < 0 || closing < open {
		return process{}, false
	}
	fields := strings.Fields(stat[closing+1:])
	if len(fields) < 2 {
		return process{}, false
	}
	parent, err := strconv.Atoi(fields[1])
	return process{stat[open+1 : closing], parent}, err == nil
}

// descendants returns the processes below root with a name, at any depth:
// WebKit may start its processes through the sandbox's.
func descendants(procs map[int]process, root int, name string) []int {
	var found []int
	for pid, p := range procs {
		for parent, seen := p.parent, 0; parent > 1 && seen < len(procs); parent, seen = procs[parent].parent, seen+1 {
			if parent == root {
				if p.name == name {
					found = append(found, pid)
				}
				break
			}
		}
	}
	return found
}
