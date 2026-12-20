//go:build !windows && !linux

package telemetry

func osVersion() string { return "" }
