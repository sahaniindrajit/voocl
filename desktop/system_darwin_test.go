package desktop

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"testing"
)

func TestWriteLaunchAgent(t *testing.T) {
	file := filepath.Join(t.TempDir(), "LaunchAgents", appID+".plist")
	exe := `/Users/a & "b"/Voocl <1>.app/Contents/MacOS/voocl`
	if err := writeLaunchAgent(file, exe, true); err != nil {
		t.Fatal(err)
	}
	if out, err := exec.CommandContext(t.Context(), "plutil", "-lint", file).CombinedOutput(); err != nil {
		t.Fatalf("plutil -lint: %v: %s", err, out)
	}
	out, err := exec.CommandContext(t.Context(), "plutil", "-convert", "json", "-o", "-", file).Output()
	if err != nil {
		t.Fatal(err)
	}
	var agent struct {
		Label            string
		ProgramArguments []string
		RunAtLoad        bool
	}
	if err := json.Unmarshal(out, &agent); err != nil {
		t.Fatal(err)
	}
	if agent.Label != appID || !slices.Equal(agent.ProgramArguments, []string{exe, BackgroundArg}) || !agent.RunAtLoad {
		t.Errorf("launch agent = %+v", agent)
	}

	for range 2 { // removing it twice is fine
		if err := writeLaunchAgent(file, exe, false); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := os.Stat(file); !os.IsNotExist(err) {
		t.Errorf("the launch agent is still there: %v", err)
	}
}
