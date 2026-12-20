# Voocl

**Open-source, bring-your-own-key voice dictation.** Hold a hotkey, speak, and clean text is pasted into whatever app you're using. No subscription, no word limits — you pay your AI provider directly, or run everything locally for free.

> **Status:** getting ready for the first release on Windows, Linux and macOS.

## Install

> The first release is being prepared. Until it's out, [build Voocl yourself](#development).

On Windows 10 or 11, open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.ps1 | iex
```

This installs Voocl for your user account, without administrator rights, and starts it. Run it again to update. To remove Voocl, go to Windows **Settings → Apps → Installed apps**.

With [Scoop](https://scoop.sh):

```powershell
scoop install https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl.json
```

On Linux, open a terminal and run:

```bash
curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh
```

Debian, Ubuntu, Fedora and openSUSE get a package, which asks for your password. Other systems get an AppImage in `~/.local/bin`. Run it again to update, or with `| sh -s -- --uninstall` to remove Voocl. It needs Ubuntu 24.04, Debian 13, Fedora 40 or something as new, and an X11 session or a Wayland session on GNOME 48, KDE Plasma 6 or newer.

On a Mac with macOS 12 or newer, open Terminal and run the same line. It puts Voocl in Applications and starts it. Run it again to update, or with `| sh -s -- --uninstall` to remove Voocl. Releases aren't signed by Apple yet, so a `Voocl.app` downloaded with a browser won't open without a detour through System Settings; the script avoids that.

Both scripts check the download against the release's checksums. You can read them first: [Windows](scripts/install.ps1), [Linux and macOS](scripts/install.sh).

## Why Voocl

Tools like Wispr Flow and Typeless are great, but they're subscriptions, and the ones that let you bring your own API key usually put it behind a paid plan. Voocl is free and open source: plug in your own key and pay only for what you actually use.

## What it does

- **Works in any app.** Hold `Ctrl+Alt`, speak, let go: the text appears at your cursor. For longer texts there's a hands-free mode.
- **Cleans up what you say.** Filler words, repeats and slips disappear, punctuation and lists come out right. Or get a formal version, or every word exactly as you said it.
- **Your own key, or none.** OpenAI, Claude, or fully local with NVIDIA Parakeet: free, and without internet.
- **Edits by voice.** Select text and say "make this shorter".
- **Knows your words.** A dictionary for names, snippets for texts you need often, and a style for each app.
- **Translates.** Speak English and get the text in another language.
- **Stays out of the way.** It lives in the tray, with no window open while you don't need one. History stays on your computer.

The [user guide](docs/GUIDE.md) explains everything.

## Roadmap

Windows reaches full feature parity first, then Linux, then macOS. See [ROADMAP.md](ROADMAP.md) and the full feature list in [docs/FEATURES.md](docs/FEATURES.md).

## Tech stack

- [Go](https://go.dev) core
- [Wails v3](https://v3.wails.io) for the desktop shell
- React + TypeScript + [shadcn/ui](https://ui.shadcn.com) for the UI

## Development

**Prerequisites:** Go 1.26+, Node.js 22+, a C compiler (on Windows: `winget install BrechtSanders.WinLibs.POSIX.UCRT`, then open a new terminal), on Linux the packages `libgtk-4-dev` and `libwebkitgtk-6.0-dev`, and the Wails CLI:

```bash
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.0.0
wails3 doctor   # checks your system for missing dependencies
```

**Run in development mode** (hot reload):

```bash
wails3 dev
```

**Build a production binary:**

```bash
wails3 build
```

The output goes to `bin/`.

Before contributing, read [CONTRIBUTING.md](CONTRIBUTING.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/CODING_GUIDELINES.md](docs/CODING_GUIDELINES.md).

## Privacy

- Your API keys are stored in your system's secure credential store.
- Audio and text go only to the provider you choose, or nowhere at all in local mode.
- History is stored on your computer only, as text.
- Released versions look for updates on GitHub. They can also count installs, once a day: a random ID, the version of Voocl and of your operating system, and nothing else. First-run setup tells you about it, and you can switch it off in Settings.

## Credits

- Local transcription uses [Parakeet TDT 0.6B v2](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2) by NVIDIA, licensed under [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/) and converted to ONNX by the [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) project (Apache-2.0), which also runs it.

## License

[GPL-3.0](LICENSE) © Indrajit Sahani
