// Package telemetry counts installs: at most once a day it sends a random ID,
// the version and the system to one address (docs/SPEC.md §16). It never sends
// anything about what the user says or does.
package telemetry
