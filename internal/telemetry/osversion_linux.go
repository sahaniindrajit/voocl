package telemetry

import (
	"os"
	"strings"
)

// osVersion returns the distribution, such as "ubuntu 24.04".
func osVersion() string {
	data, err := os.ReadFile("/etc/os-release")
	if err != nil {
		return ""
	}
	return parseRelease(string(data))
}

func parseRelease(text string) string {
	values := map[string]string{}
	for line := range strings.SplitSeq(text, "\n") {
		if key, value, ok := strings.Cut(line, "="); ok {
			values[key] = strings.Trim(strings.TrimSpace(value), `"'`)
		}
	}
	return strings.TrimSpace(values["ID"] + " " + values["VERSION_ID"])
}
