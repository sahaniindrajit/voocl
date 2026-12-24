# Roadmap

Windows comes first and must reach full feature parity (M1–M5) before Linux and macOS work starts. Feature numbers refer to [docs/FEATURES.md](docs/FEATURES.md), behaviour details to [docs/SPEC.md](docs/SPEC.md).

## Open inputs

Things only the maintainer can provide. Work that needs one of these stops until it's available.

| Needed by | Input | Status |
|---|---|---|
| M1 end (and every milestone) | Manual testing on Windows, with feedback as issues | Ongoing |
| M1 | OpenAI API key for the maintainer's own testing (never committed) | Pending |
| M1 | Approval of the floating bar look (screenshot or GIF from the maintainer's test) | Pending |
| M2 | Anthropic API key for testing | Pending |
| M2 | Hugging Face mirror for the Parakeet model | Not needed: the original is pinned by revision and checksum |
| M4 | App icon and logo | Drawn by `scripts/icons`, maintainer can still change it |
| M4 | Domain for the install script and landing page (`voocl.…`) | Pending |
| M4 | Install-ping endpoint: Cloudflare account and Worker URL, set as the repository variable `VOOCL_PING_URL` | Pending, off until then |
| M4 | winget submission, possible once a release is published | Pending |
| M4 | Decision: landing page now or README only | Pending |
| M6 | Flathub submission, possible once a release is published | Pending |
| M7 | Homebrew tap: a repository named `homebrew-voocl` | Pending |
| M7 | Apple Developer ID (paid account), so a downloaded `Voocl.app` opens without a warning and keeps Accessibility after updates | Pending |
| Later | Code signing (SignPath Foundation application) | Not started |

## M1: Core loop (Windows)

Hold a key, speak, get text pasted.

- [x] Remove the Wails template demo and its lint/format exclusions (`frontend/eslint.config.js`, `frontend/.prettierignore`)
- [x] Settings file with defaults and versioning
- [x] Global hotkeys via low-level keyboard hook: push-to-talk, hands-free, lock, cancel, short-tap ignore (#1–6)
- [x] Microphone capture, 16 kHz mono, in memory
- [x] Session state machine with tests
- [x] OpenAI transcription
- [x] Paste with clipboard save/restore, paste last, copy last, clipboard fallback (#12–15)
- [x] Native floating bar overlay (#35)
- [x] Tray icon and menu (#36)
- [x] API key stored in Windows Credential Manager

## M2: Cleanup and provider modes

- [x] Cleanup prompt builder with Raw / Clean / Formal styles (#16–21, #24)
- [x] OpenAI cleanup
- [x] Claude mode: Parakeet transcription + Claude Haiku cleanup
- [x] Local mode: Parakeet transcription, raw output
- [x] Local model download from Hugging Face, checksum, lazy load and idle unload
- [x] Mode switching in settings and tray

## M3: Personalization and the app

- [x] Personal dictionary (#26)
- [x] Snippets / text replacements (#27)
- [x] History with search, copy, paste again, retention (#37–38)
- [x] Retry failed transcription (#39)
- [x] Usage and cost screen (#40)
- [x] Settings: microphone, sounds, launch at startup, floating bar, shortcuts, Wispr preset (#6–7, #41–43)
- [x] First-run setup (#44)

## M4: Public v1.0 for Windows

- [x] Install script (`install.ps1`) and uninstall
- [x] Release workflow: build, checksums, GitHub Release on tag
- [x] Auto-updater
- [x] Anonymous install ping, documented, can be switched off (#45)
- [x] Scoop manifest with every release
- [ ] winget, after the first release is out
- [x] User documentation ([docs/GUIDE.md](docs/GUIDE.md))
- [ ] Landing page (needs a domain, see Open inputs)
- [x] Performance check on Windows: 35 MB with the window closed, 1.2–1.4 s locally (targets: 40 MB, 2 s)
- [ ] Performance check with a real OpenAI key (target: 1 s). Voocl itself adds about 0.1 s

## M5: Windows parity

- [x] Edit selected text by voice (#31)
- [x] Translation mode (#32)
- [x] Per-app styles (#25)
- [x] Developer formatting (#22)
- [x] Multiple shortcuts, mouse buttons, "press enter" (#8–9)
- [x] Mute media while dictating (#46)

## M6: Linux

- [x] Hotkeys, paste, overlay, tray on X11
- [x] Secret Service key storage
- [x] AppImage, .deb, .rpm, install script
- [x] Hotkeys and paste on Wayland, through portals
- [ ] Flathub (needs an account, see Open inputs)

## M7: macOS

- [x] Hotkeys, paste via Accessibility, overlay, menu bar
- [x] Keychain key storage
- [x] Install script
- [ ] Homebrew tap (needs a repository, see Open inputs)

## M8: Better than Wispr Flow (from the maintainer's first test)

- [x] Redesign the app window: clean, modern, on par with Wispr Flow (sidebar with icons, a home page, history rows with actions)
- [x] New logo and app icon
- [x] Setup: an interactive shortcut step (press the shortcut to continue), with a way to change the shortcuts there
- [x] Setup: suggestions of what to say in "Try it", like Wispr Flow and Typeless
- [x] Pleasant, short start and stop sounds instead of the high beep
- [x] A shorter floating bar
- [x] "System default" microphone follows the default device, such as headphones plugged in later
- [x] Local mode removes filler words (um, uh, ah) and repeats, and offers the cleanup levels too
- [x] UI review by five jurors until every part scores 9 or more out of 10
- [x] Take-backs ("scratch that", "sorry, remove that") work in every mode, Local too
- [x] Claude mode: transcribe and clean up during pauses, so less is left to do at the end
- [x] Apps show their own icon, read from the computer

## Later

Whisper mode, languages beyond English, auto-learned dictionary, on-screen name context, writing-style learning, notification categories, file tagging, paid cloud provider.
