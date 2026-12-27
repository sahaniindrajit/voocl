# 0008: Shortcuts and key presses through portals on Wayland

- **Status:** Accepted
- **Date:** 2026-12-20

## Context

In a Wayland session, apps can't see keys while another app has the focus, and they can't press keys in other apps ([0007](0007-linux-x11.md)). Desktops offer portals for both, over D-Bus:

- **GlobalShortcuts** (GNOME 48, KDE Plasma 6 and later): the app names its actions and suggests shortcuts, and the desktop asks the user and reports presses and releases. A shortcut needs a key next to the modifiers: `Ctrl+Alt` alone is impossible. Changing shortcuts later happens in the desktop's settings, or through the portal from version 2 on.
- **RemoteDesktop**: the app may press keys after the user agrees. With a token the desktop remembers the answer, so it asks once. While a session is open, GNOME shows a screen-sharing icon in the top bar.

Xwayland still runs on these desktops, and X windows still show above Wayland windows. GNOME keeps the X clipboard in step with the Wayland one both ways. KDE Plasma only passes what X apps copy on to Wayland apps; what Wayland apps copy reaches X apps only while one of them has the focus. KDE Plasma and wlroots desktops offer the data control extension instead, which lets an app read and fill the clipboard without a window.

## Decision

- When `WAYLAND_DISPLAY` is set or the session type is `wayland`, shortcuts come from the GlobalShortcuts portal and key presses go through the RemoteDesktop portal (`internal/portal`, with `github.com/godbus/dbus/v5`). The floating bar and sounds stay on X11 through Xwayland.
- The clipboard is the desktop's own, through data control, where the desktop offers it (`internal/wayland`, which speaks the Wayland protocol in Go). Elsewhere, as on GNOME, it's the X clipboard through Xwayland.
- KDE Plasma's extension for taskbars (`org_kde_plasma_window_management`) tells which app has the focus. Voocl connects for a moment when a dictation starts, reads the apps' names, and skips the windows' titles. The desktop entry asks for the extension, because KWin can limit it to apps that do. Other desktops have no counterpart that Voocl uses. (Added 2026-12-27.)
- Voocl asks for both after the setup has explained why, not at start. Later starts check quietly, and only ask again if the user hasn't said no.
- The RemoteDesktop session is opened for each paste and closed right after, so the screen-sharing icon only flashes. Its token is kept in `desktop-permission.json` in the settings folder, mode 0600. Desktops that give no token keep the session open.
- Text is pasted with `Shift+Insert`, which pastes the clipboard in apps and the primary selection in terminals. Voocl offers the text as both.
- Push-to-talk is suggested as `Alt+Shift+D`. Cancel has no suggested shortcut, because `Esc` belongs to the apps: the bar's ✕ cancels.
- GNOME reports no release when a modifier is let go before the other key. It repeats presses while the keys are held, at the keyboard repeat rate, so the end of the repeats counts as the release.

## Consequences

- Wayland users get shortcuts and pasting after two questions from their desktop. Desktops without the portals get an explanation and the advice to choose an X11 session.
- Modifier-only push-to-talk, holding `Space` to switch to hands-free, `Esc` to cancel and terminal detection aren't available on Wayland, and pasting can't refocus the app. Per-app styles, app names and icons only work on KDE Plasma; elsewhere the app the user is in is unknown.
- Shortcuts are changed in the desktop's settings. The setup and Settings show the ones the desktop reports.
- On KDE Plasma 6.6, shortcuts, the clipboard and copying were tested in a session without a screen. Its RemoteDesktop portal needs screen sharing, which that session couldn't offer, so pasting through it is untested. If the portal fails, Voocl copies the text and says so.
