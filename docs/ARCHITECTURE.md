# Architecture

This document describes how Voocl is structured and why. Read it before adding a package or moving code. Feature scope lives in [FEATURES.md](FEATURES.md), exact behaviour and defaults in [SPEC.md](SPEC.md), conventions in [CODING_GUIDELINES.md](CODING_GUIDELINES.md), and design decisions in [decisions/](decisions/).

## Overview

Voocl is a single desktop process:

- a **Go core** that does all the work (hotkeys, audio, providers, pasting, storage),
- a **native floating bar** drawn by the core (no webview),
- a **tray icon**, always present,
- a **React UI** in a Wails webview window, created only when the user opens it and destroyed when closed.

While idle, only the Go core and the tray are running.

## Dictation flow

```
 Hotkey                                 Floating bar (Listening… / Processing…)
   │                                                ▲
   ▼                                                │ state events
┌──────────────────────────── Session controller ─────────────────────────────┐
│  Idle → Recording → Transcribing → Cleaning → Pasting → Idle                 │
│  cancel · short-tap ignore · hands-free lock · 5-min cap · retry             │
└──────────────────────────────────────────────────────────────────────────────┘
   │ PCM           │ text             │ text             │ final text
   ▼               ▼                  ▼                  ▼
 Audio  ──►   Transcriber  ──►     Cleaner     ──►   Text rules  ──►  Paster
 capture      OpenAI or         OpenAI, Haiku       snippets and      clipboard save,
 (16 kHz)     Parakeet          or Raw              replacements      Ctrl+V, restore
                                                                         │
                                                                         ▼
                                                           History + usage (SQLite)
```

1. **Hotkey** events (down, up, lock, cancel) are sent to the session controller.
2. **Audio capture** records 16 kHz mono PCM into memory while recording.
3. **Transcriber** turns audio into text. The personal dictionary is passed as a vocabulary hint.
4. **Cleaner** applies the selected style (Raw / Clean / Formal) using the dictionary.
5. **Text rules** apply snippets and replacements deterministically.
6. **Paster** saves the clipboard, writes the text, sends `Ctrl+V`, and restores the clipboard. If pasting fails, the text stays on the clipboard and the user is notified.
7. **History and usage** record the final text, durations, token counts and estimated cost.

## Session controller

`internal/session` owns the dictation lifecycle. It is a state machine running in **one goroutine** that receives events over a channel, so state is never shared across goroutines and no locks are needed.

| State | Entered when | Leaves when |
|---|---|---|
| `Idle` | Startup, or after paste/cancel/error | Hotkey down / hands-free start |
| `Recording` | Hotkey down | Release (push-to-talk), stop (hands-free), `Esc`, 5-minute cap |
| `Transcribing` | Recording stopped with enough audio | Transcript ready, error, cancel |
| `Cleaning` | Transcript ready | Clean text ready, error, cancel |
| `Pasting` | Final text ready | Paste done or fallback used |

Rules:

- A push-to-talk press shorter than 0.5 s returns to `Idle` without sending anything.
- `Space` while holding push-to-talk switches to hands-free.
- `Esc` in any active state cancels and discards everything.
- On transcription failure, the last recording is kept in memory so the user can retry. It is dropped on the next successful recording, on dismiss, or on exit (see SPEC.md §3).
- Slow steps (transcribe, clean, paste) run in worker goroutines owned by the session. Their results come back as events, and results from a cancelled dictation are ignored.
- Each state change is published as an event for the overlay and the UI.

## Provider modes

The session depends on two small interfaces, defined in `internal/session`:

```go
type Transcriber interface {
    Transcribe(ctx context.Context, clip audio.Clip, opts provider.TranscribeOptions) (provider.Transcript, error)
}

type Cleaner interface {
    Clean(ctx context.Context, text string, opts cleanup.Options) (cleanup.Result, error)
}
```

`internal/cleanup` implements `Cleaner`: it owns the prompts and checks the replies, and `cleanup.Rules` cleans up by fixed rules for Local mode. Cloud providers only implement its small `Completer` interface (send instructions and text, get a reply).

Exactly one mode is active at a time:

| Mode | Transcriber | Cleaner |
|---|---|---|
| OpenAI | `provider/openai` | `cleanup` with `provider/openai` |
| Claude | `provider/parakeet` | `cleanup` with `provider/anthropic` (Claude Haiku) |
| Local | `provider/parakeet` | `cleanup.Rules` (fixed rules, no model; Raw skips it) |

Modes are assembled in one place (`internal/engine/setup.go`), again for every dictation, so changed settings apply to the next one. Adding a provider means a new package under `internal/provider/` plus one registration there.

`provider.Transcript` and `cleanup.Result` carry usage data (audio seconds, input/output tokens, model) so cost can be computed without provider-specific code elsewhere.

## Packages

```
voocl/
├── main.go                 # wiring only
├── internal/
│   ├── engine/             # connects all parts, mode assembly, user-facing messages
│   ├── session/            # state machine and dictation pipeline
│   ├── hotkey/             # global shortcuts (hotkey_windows.go: low-level hook)
│   ├── audio/              # microphone capture, device list, WAV encoding
│   ├── provider/           # shared types, errors and HTTP retry helper
│   │   ├── openai/         # transcription + completions
│   │   ├── anthropic/      # completions
│   │   └── parakeet/       # Transcriber via sherpa-onnx, in a helper process
│   ├── activeapp/          # which app has the focus, which are open
│   ├── appicon/            # reads the icons of installed programs, keeps small copies
│   ├── cleanup/            # styles, prompts, checks on replies
│   ├── database/           # opens the SQLite file, migrations
│   ├── textrules/          # dictionary, snippets and replacements
│   ├── paste/              # clipboard + key injection (paste_windows.go)
│   ├── overlay/            # native floating bar (overlay_windows.go)
│   ├── mute/               # silences the speakers while recording
│   ├── sound/              # start, stop and error tones
│   ├── history/            # SQLite store, retention cleanup
│   ├── usage/              # price table, cost and stats
│   ├── settings/           # settings file, defaults, migrations
│   ├── keystore/           # API keys in the OS keyring
│   ├── localmodel/         # model and runtime download, checksums
│   ├── telemetry/          # anonymous install ping
│   ├── update/             # keeps the newest version ready to install
│   ├── clock/              # time abstraction, with a fake for tests
│   ├── win32/              # Win32 key input, windows and sound devices shared by Windows code
│   ├── x11/                # X server connection, keys and windows shared by Linux code
│   ├── portal/             # desktop portals on Wayland: shortcuts and key presses over D-Bus
│   ├── wayland/            # Wayland protocol in Go: the clipboard through data control, the focused app on KDE
│   ├── macos/              # Accessibility, key presses and the apps in front, on macOS
│   └── logging/            # slog setup, rotating file
├── desktop/                # Wails app: tray icon and menu, main window, autostart, updates
├── services/               # thin services bound to the UI by Wails
├── frontend/src/
│   ├── pages/              # home, dictionary, snippets, style, usage, settings, onboarding
│   ├── components/ui/      # shadcn/ui components (generated)
│   ├── components/         # app components
│   ├── hooks/              # one hook per service or event stream
│   └── lib/                # small utilities
├── docs/
├── scripts/                # install and uninstall scripts with their test, icon drawing,
│                           # e2e/: in CI, a dictation from start to finish on macOS, and
│                           # pictures of every page on Linux and macOS
└── .github/workflows/
```

### Dependency rules

- Imports flow one way: `main → desktop → services → engine → everything else in internal/`.
- `engine` is the app without its windows. It holds no Wails code, so whole dictations are tested without the UI. Tests replace the parts that touch the system.
- `internal/` packages never import `services`, `desktop`, `main` or any Wails package. Core logic can be tested without the GUI.
- Providers never import each other or `session`.
- OS-specific code lives in `_windows.go`, `_linux.go`, `_darwin.go` files inside the package that needs it. Each package exposes the same API on every OS. Unsupported platforms return `ErrUnsupported`.

## Platform layer (Windows)

| Concern | Approach |
|---|---|
| Hotkeys | `SetWindowsHookEx(WH_KEYBOARD_LL)` on a dedicated goroutine with `runtime.LockOSThread` and a message loop. Needed for modifier-only shortcuts such as `Ctrl+Alt`. |
| Paste | Clipboard via Win32 clipboard APIs, `SendInput` for `Ctrl+V`. Previous clipboard content is restored after a short delay. |
| Overlay | A layered, top-most, non-activating window (`WS_EX_LAYERED \| WS_EX_TOPMOST \| WS_EX_NOACTIVATE \| WS_EX_TOOLWINDOW`) that never takes focus from the target app. Frames are drawn in Go (`golang.org/x/image`) with an embedded font and shown with `UpdateLayeredWindow`; the frame timer only runs while something moves. |
| Elevated windows | Windows blocks input from a normal process into apps running as Administrator. Paste falls back to the clipboard and the limitation is documented. |

## Platform layer (Linux)

Works in X11 sessions ([0007](decisions/0007-linux-x11.md)), and in Wayland sessions through portals and Xwayland ([0008](decisions/0008-linux-wayland.md)).

| Concern | Approach |
|---|---|
| Hotkeys | Raw key events from the X input extension. Keys that apps must not see are grabbed while they matter. |
| Paste | Voocl owns the clipboard (`CLIPBOARD` selection) and hands its contents to apps that ask, in pieces if they're large. `Ctrl+V` is pressed with the XTEST extension; terminals get `Ctrl+Shift+V`, and old ones `Shift+Insert`. Afterwards Voocl offers the previous contents itself. On exit a clipboard manager takes over, if there is one. |
| Active app | The focused window's `WM_CLASS`, with the name from its desktop entry. On KDE Plasma in Wayland sessions, the window's app ID from `org_kde_plasma_window_management` ([0008](decisions/0008-linux-wayland.md)). |
| Window | WebKitGTK 6 without the graphics card, which takes half the memory. WebKit runs pages in a sandbox, and some systems forbid that to apps they don't know: the `.deb` brings an AppArmor profile, and where no sandbox can be created, Voocl turns it off instead of crashing. The window only ever shows Voocl's own pages. Ten seconds after it closes, Voocl gives memory back and ends WebKit's network process, which WebKit would keep; the next window starts a new one. |
| Installation | `.deb` and `.rpm` with nfpm, and an AppImage that brings GTK and WebKit (`build/linux`). |
| Overlay | A window the window manager doesn't handle (override-redirect), so it never gets the focus. It has an alpha channel if a compositor runs, and the shape of the pill otherwise. Clicks outside of its buttons go to the app below (input shape). |
| Wayland | `portal.Needed()` decides. `hotkey` binds Voocl's actions with the GlobalShortcuts portal instead of reading keys, and `paste` presses `Shift+Insert` with the RemoteDesktop portal. The clipboard is the desktop's own through data control where it's offered (KDE Plasma, wlroots), and the X clipboard otherwise (GNOME keeps both in step). The overlay and sounds stay on X11 through Xwayland. The engine asks the desktop when the setup asks (`AskDesktop`) and checks quietly at start. The RemoteDesktop token lives in `desktop-permission.json`. |

## Platform layer (macOS)

| Concern | Approach |
|---|---|
| Hotkeys | An event tap (`CGEventTapCreate`) on the session sees keys and the extra mouse buttons, and drops the ones that are Voocl's. Modifiers come as changes of the flags. A tap needs **Accessibility**; `hotkey` waits for it. Held modifiers are checked against the flags macOS keeps, except right after a press, while that record may lag. |
| Paste | The general pasteboard (AppKit), and `Command+V` pressed with `CGEventPost`, which also needs Accessibility. `internal/macos` holds what both packages call: the permission, pressing keys, and the apps in front. |
| Active app | The front app's bundle identifier (`NSWorkspace`), and the windows on screen front to back (`CGWindowListCopyInfo`) for the apps a style can be chosen for. |
| Floating bar | A borderless `NSPanel` that never activates Voocl, on every Space and over full-screen apps. It shows the picture `overlay` draws, as a layer's contents, and lets clicks through except over a button. AppKit runs it on the main thread, which Wails keeps going; the bar waits for that thread only briefly, since the main thread waits for the bar when the app quits. |
| Menu bar | Voocl runs as an accessory app (`LSUIElement`): an icon in the menu bar, none in the Dock. The idle icon is a template image that macOS colors to suit the menu bar. |
| Folders | Settings, history, logs and models all live in `~/Library/Application Support/Voocl`. Caches would be the usual place for models, but macOS may empty it. |
| Sounds | Played with `malgo`, as on Linux. Speakers are muted with AppleScript (`set volume output muted`), the way the volume keys do. |
| Local model | The `sherpa-onnx` runtime for Apple silicon or Intel, downloaded like on other systems. |

## Audio

- Capture with `malgo` (miniaudio) at 16 kHz, mono, 16-bit PCM.
- Audio is kept in memory only and never written to disk.
- Sent to OpenAI as WAV (about 2 MB per minute, under the 25 MB API limit at the 5-minute cap).
- Recordings shorter than 0.5 s or containing only silence are discarded.

## Local model

- NVIDIA Parakeet TDT 0.6B (English, INT8 ONNX), run through `sherpa-onnx`.
- Downloaded on demand from Hugging Face, pinned to a commit, with the archive on sherpa-onnx's GitHub Releases as a fallback. The runtime (8 MB) comes from GitHub Releases as well. Everything is verified with SHA-256 before it's used.
- Runs in a helper process: Voocl's own executable started as `voocl speech-worker` ([0006](decisions/0006-local-model-process.md)). It starts when a recording starts and ends after 5 minutes of inactivity. Never started with the app.
- The app sends audio over stdin and gets text over stdout. Long recordings are split at pauses, into pieces of at most 20 seconds. Finished pieces are transcribed while the recording goes on, and the rest in every pause as a draft, so the wait at the end stays short. The session cleans up drafts early as well (`internal/session/ahead.go`).
- Stored in the local data folder, see below.

## Storage

Voocl has two folders. On Windows they are `%APPDATA%\Voocl` (config) and `%LOCALAPPDATA%\Voocl` (local data), on Linux `~/.config/Voocl` and `~/.local/share/Voocl`.

| Data | Location | Format |
|---|---|---|
| Settings | config, `settings.json` | JSON with a `version` field and migrations |
| History, dictionary, snippets, usage | config, `voocl.db` | SQLite (pure-Go driver) with migrations |
| API keys | Windows Credential Manager, Secret Service on Linux, Keychain on macOS | via `go-keyring` |
| Local model and its runtime | local data, `models` | ONNX files, libraries |
| App icons | local data, `icons` | A small PNG or SVG file per app, named by a hash |
| Logs | local data, `logs` | Rotating text files |

History stores text only, never audio. Entries older than the retention setting (default 30 days) are deleted on startup and once a day, and with them the icons of apps that are no longer in it.

## UI

- **Tray** menu: Open Voocl, Paste last transcript, Microphone, Mode, Quit.
- **Main window** pages: Home/History, Dictionary, Snippets, Style, Usage, Settings, plus first-run setup.
- The window is created when opened and destroyed when closed.
- **Go is the source of truth.** The UI reads data through generated bindings and refreshes on events from Go:

| Event | Payload |
|---|---|
| `session:state` | Current session state |
| `history:changed` | None (UI refetches) |
| `settings:changed` | None (UI refetches) |
| `model:download` | Download progress |

- Frontend stack: React, TypeScript, Tailwind v4, shadcn/ui, `wouter` for routing, `sonner` for toasts, `@phosphor-icons/react` for icons, Schibsted Grotesk (from Fontsource, bundled) for type. No global state library; data lives in hooks backed by bindings and events.

## Usage and cost

- `internal/usage` holds a price table per model (per audio minute for transcription, per million tokens for cleanup).
- Each history entry stores audio seconds, tokens, model and estimated cost.
- The Usage page shows totals, a year of days, the streak and the apps dictated into; a dictation's details show its cost. Local transcription costs $0.
- Prices are estimates and are labeled as such.

## Telemetry

- Off by default. If the user switches it on in Settings, one anonymous ping a day: random install ID, app version, OS version.
- Never includes audio, text, keys, usage or settings.
- Documented in the README.

## Performance targets

| Metric | Target |
|---|---|
| Idle RAM (tray only) | under 40 MB |
| Hotkey release → pasted text (cloud) | under 1 s for a short dictation |
| Hotkey release → pasted text (local) | under 2 s for a short dictation |
| Hotkey press → overlay visible | under 50 ms |
| Startup to tray ready | under 1 s |

Changes that affect these numbers must be measured before merging.

## Security

- API keys only in the OS keyring, never in files, logs or the database.
- Logs record events and error causes, never audio, transcripts or keys.
- All provider calls use HTTPS with timeouts.
- Model files are verified by checksum before use.
