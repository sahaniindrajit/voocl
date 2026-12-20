// Package engine connects the parts of Voocl: hotkeys, microphone, session,
// providers, floating bar, storage and settings. Everything the windows and
// the tray show or do goes through an Engine.
//
// It knows nothing about the UI framework, so whole dictations can be tested
// without it.
package engine
