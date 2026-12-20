package services

import (
	"context"
	"errors"
	"strings"
)

// Updates offers a new version that's ready to install.
type Updates interface {
	// UpdateReady returns the version, or "" if there's none.
	UpdateReady() string
	// RestartToUpdate ends this version and starts the new one.
	RestartToUpdate(ctx context.Context) error
}

// Links opens web addresses.
type Links interface {
	OpenLink(ctx context.Context, url string) error
}

// About describes this copy of Voocl and offers new versions.
type About struct {
	Base
	version        string
	countsInstalls bool
	updates        Updates
	links          Links
}

// NewAbout returns the About service.
func NewAbout(base Base, version string, countsInstalls bool, updates Updates, links Links) *About {
	return &About{base, version, countsInstalls, updates, links}
}

// Version returns the version, such as "0.1.0", or "dev" for a local build.
func (a *About) Version() string { return a.version }

// CountsInstalls reports whether this build counts installs, unless the user
// switches it off.
func (a *About) CountsInstalls() bool { return a.countsInstalls }

// OpenLink opens a web address in the user's browser.
func (a *About) OpenLink(ctx context.Context, url string) error {
	if !strings.HasPrefix(url, "https://") {
		return a.message(errors.New("open a link: not a web address"))
	}
	return a.message(a.links.OpenLink(ctx, url))
}

// UpdateReady returns the version that can be installed now, or "".
func (a *About) UpdateReady() string { return a.updates.UpdateReady() }

// RestartToUpdate installs the new version and starts it.
func (a *About) RestartToUpdate(ctx context.Context) error {
	return a.message(a.updates.RestartToUpdate(ctx))
}
