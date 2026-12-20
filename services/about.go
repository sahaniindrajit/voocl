package services

// About describes this copy of Voocl.
type About struct{ version string }

// NewAbout returns the About service.
func NewAbout(version string) *About { return &About{version} }

// Version returns the version, such as "0.1.0", or "dev" for a local build.
func (a *About) Version() string { return a.version }
