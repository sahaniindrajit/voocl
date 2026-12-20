package services

import "context"

// Updates offers a new version that's ready to install.
type Updates interface {
	// UpdateReady returns the version, or "" if there's none.
	UpdateReady() string
	// RestartToUpdate ends this version and starts the new one.
	RestartToUpdate(ctx context.Context) error
}

// About describes this copy of Voocl and offers new versions.
type About struct {
	Base
	version        string
	countsInstalls bool
	updates        Updates
}

// NewAbout returns the About service.
func NewAbout(base Base, version string, countsInstalls bool, updates Updates) *About {
	return &About{base, version, countsInstalls, updates}
}

// Version returns the version, such as "0.1.0", or "dev" for a local build.
func (a *About) Version() string { return a.version }

// CountsInstalls reports whether this build counts installs, unless the user
// switches it off.
func (a *About) CountsInstalls() bool { return a.countsInstalls }

// UpdateReady returns the version that can be installed now, or "".
func (a *About) UpdateReady() string { return a.updates.UpdateReady() }

// RestartToUpdate installs the new version and starts it.
func (a *About) RestartToUpdate(ctx context.Context) error {
	return a.message(a.updates.RestartToUpdate(ctx))
}
