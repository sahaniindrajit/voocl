# Voocl

**Open-source, bring-your-own-key voice dictation.** Hold a hotkey, speak, and clean text is pasted into whatever app you're using. No subscription, no word limits — you pay your AI provider directly, or run everything locally for free.

> **Status:** early development. Windows first, then Linux, then macOS.

## Install

> The first release is being prepared. Until it's out, [build Voocl yourself](#development).

On Windows 10 or 11, open PowerShell and run:

```powershell
irm https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.ps1 | iex
```

This installs Voocl for your user account, without administrator rights, and starts it. Run it again to update. To remove Voocl, go to Windows **Settings → Apps → Installed apps**.

The script checks the download against the release's checksums. You can [read it first](scripts/install.ps1).

With [Scoop](https://scoop.sh):

```powershell
scoop install https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl.json
```

## Why Voocl

Tools like Wispr Flow and Typeless are great, but they're subscriptions, and the ones that let you bring your own API key usually put it behind a paid plan. Voocl is free and open source: plug in your own key and pay only for what you actually use.

## Planned features

- **Push-to-talk** and **hands-free** dictation modes
- Works in any app: transcribed text is pasted at your cursor
- **Bring your own key:** OpenAI for transcription, Claude or OpenAI for cleanup
- **Local mode:** on-device transcription (NVIDIA Parakeet), no key or internet needed
- AI cleanup: removes filler words, fixes punctuation, handles self-corrections
- Local history, nothing stored in the cloud
- Lightweight: lives in the tray, no window running when idle

## Roadmap

Windows reaches full feature parity first, then Linux, then macOS. See [ROADMAP.md](ROADMAP.md) and the full feature list in [docs/FEATURES.md](docs/FEATURES.md).

## Tech stack

- [Go](https://go.dev) core
- [Wails v3](https://v3.wails.io) for the desktop shell
- React + TypeScript + [shadcn/ui](https://ui.shadcn.com) for the UI

## Development

**Prerequisites:** Go 1.26+, Node.js 22+, a C compiler (on Windows: `winget install BrechtSanders.WinLibs.POSIX.UCRT`, then open a new terminal), and the Wails CLI:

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

- Your API keys will be stored in your OS's secure credential store.
- Audio and text go only to the provider you choose, or nowhere at all in local mode.
- History is stored locally on your machine.
- Released versions look for updates on GitHub. They can also count installs, once a day: a random ID, the version of Voocl and of Windows, and nothing else. First-run setup tells you about it, and you can switch it off in Settings.

## Credits

- Local transcription uses [Parakeet TDT 0.6B v2](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2) by NVIDIA, licensed under [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/) and converted to ONNX by the [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) project (Apache-2.0), which also runs it.

## License

[GPL-3.0](LICENSE) © Indrajit Sahani
