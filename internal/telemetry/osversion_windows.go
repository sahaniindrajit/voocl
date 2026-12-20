package telemetry

import (
	"fmt"

	"golang.org/x/sys/windows"
)

// osVersion returns the version, such as "10.0.22631".
func osVersion() string {
	v := windows.RtlGetVersion()
	return fmt.Sprintf("%d.%d.%d", v.MajorVersion, v.MinorVersion, v.BuildNumber)
}
