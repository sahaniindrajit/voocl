package paste

import "context"

// Permission says whether Voocl may press keys in other apps. Only some
// desktops make the user decide that.
type Permission string

// Permissions.
const (
	// PermissionNone means that none is needed here.
	PermissionNone    Permission = ""
	PermissionUnasked Permission = "unasked"
	PermissionGranted Permission = "granted"
	PermissionDenied  Permission = "denied"
	// PermissionMissing means that this desktop doesn't let apps press keys.
	PermissionMissing Permission = "missing"
)

// guarded is a system where the user decides.
type guarded interface {
	permission() Permission
	// ask asks the user. With fresh, it also asks if the user said no before.
	// Whatever they say is in permission, and not an error.
	ask(ctx context.Context, fresh bool) error
}

// Permission returns whether Voocl may paste. Without permission, Paste leaves
// the text on the clipboard.
func (p *Paster) Permission() Permission {
	if g, ok := p.sys.(guarded); ok {
		return g.permission()
	}
	return PermissionNone
}

// AskPermission asks the user for permission, if there's a need, and returns
// when they have answered. An error means that it couldn't ask.
func (p *Paster) AskPermission(ctx context.Context) error {
	if g, ok := p.sys.(guarded); ok {
		return g.ask(ctx, true)
	}
	return nil
}

// CheckPermission makes sure that the permission from last time still counts,
// so that the desktop doesn't ask in the middle of a dictation. It doesn't
// bother users who said no.
func (p *Paster) CheckPermission(ctx context.Context) error {
	if g, ok := p.sys.(guarded); ok {
		return g.ask(ctx, false)
	}
	return nil
}
