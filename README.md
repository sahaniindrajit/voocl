<div align="center">

<img src="build/linux/io.github.sahaniindrajit.voocl.svg" width="88" alt="">

# Voocl

**Hold a key, speak, and clean text appears in whatever app you're using.**

Open-source voice dictation for Windows, Linux and macOS.<br>
Bring your own API key, or run it entirely on your computer.

[![CI](https://github.com/sahaniindrajit/voocl/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sahaniindrajit/voocl/actions/workflows/ci.yml)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-174a33)](LICENSE)

[Install](#install) · [User guide](docs/GUIDE.md) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md)

</div>

## How it works

1. Click into any text field and hold `Ctrl+Alt` (on a Mac, `Control+Option`).
2. Speak. A small bar at the bottom of the screen shows that Voocl is listening.
3. Let go. The text is pasted at your cursor.

For longer texts, `Ctrl+Alt+Space` starts and stops hands-free dictation. You can change the shortcuts, and on Wayland your desktop [asks you to confirm them](docs/GUIDE.md#on-wayland) during setup, with `Alt+Shift+D` suggested for dictating.

## Features

- **Cleans up what you say.** Filler words, repeats and slips disappear, and punctuation and lists come out right. Or choose a formal version, or every word as you said it.
- **Edits by voice.** Select text, hold `Alt+Shift+E` and say "make this shorter".
- **Knows your words.** Add names to the dictionary, and say a short phrase to insert a longer snippet.
- **Adapts to the app.** Use Raw in a chat and Formal in email.
- **Translates.** Speak English and get the text in another language.
- **Writes code terms.** "Camel case user name" becomes `userName`.
- **Never loses a dictation.** If pasting fails, the text is on your clipboard. If transcription fails, you can retry with the same recording.
- **Stays out of the way.** It lives in the tray and used about 35 MB of memory with its window closed when measured on Windows.

You dictate in English for now. Cleanup, voice editing, translation and code terms need OpenAI or Claude mode, and styles for single apps aren't available on Wayland, except on KDE Plasma.

## Choose where your speech goes

| Mode | Transcription | Cleanup | You need |
|---|---|---|---|
| **OpenAI** | OpenAI | OpenAI | An [OpenAI API key](https://platform.openai.com/api-keys) |
| **Claude** | On your computer | Claude, which gets only the text | An [Anthropic API key](https://platform.claude.com/settings/keys) |
| **Local** | On your computer | None | Nothing. It's free and works offline |

Voocl has no subscription and no word limits. With a key, you pay the provider directly, usually a fraction of a cent per dictation, and the app shows an estimate for each one. Claude and Local mode download a speech model once, about 670 MB.

## Install

**Windows** 10 (1809 or newer) or 11, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.ps1 | iex
```

**Linux or macOS**, in a terminal:

```bash
curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh
```

Run the same command again to update. Both scripts check the download against the release's checksums, and you can read them first: [Windows](scripts/install.ps1), [Linux and macOS](scripts/install.sh).

<details>
<summary><b>Download it yourself</b></summary>

<br>

Take the file for your system from the [newest release](https://github.com/sahaniindrajit/voocl/releases/latest):

| System | File | Then |
|---|---|---|
| **Windows** | [`voocl-windows-amd64.exe`](https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl-windows-amd64.exe) | Open it. If Windows warns about an unknown publisher, choose **More info**, then **Run anyway** |
| **macOS** | [`voocl-macos.zip`](https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl-macos.zip) | Unzip it, move `Voocl.app` to Applications and run the command below |
| **Ubuntu, Debian** | [`voocl-linux-amd64.deb`](https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl-linux-amd64.deb) | `sudo apt install ./voocl-linux-amd64.deb` |
| **Fedora** | [`voocl-linux-amd64.rpm`](https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl-linux-amd64.rpm) | `sudo dnf install ./voocl-linux-amd64.rpm` |
| **openSUSE** | [`voocl-linux-amd64.rpm`](https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl-linux-amd64.rpm) | `sudo zypper install --allow-unsigned-rpm ./voocl-linux-amd64.rpm` |
| **Other Linux** | [`voocl-linux-amd64.AppImage`](https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl-linux-amd64.AppImage) | `chmod +x voocl-linux-amd64.AppImage`, then open it |

Voocl isn't signed by Apple yet, so macOS blocks a downloaded copy until you run this once:

```bash
xattr -dr com.apple.quarantine /Applications/Voocl.app
```

On Windows, a copy you download yourself doesn't update itself. Quit Voocl from its tray icon and replace the file with the newer one.

</details>

<details>
<summary><b>Requirements, Scoop and uninstalling</b></summary>

<br>

- **Windows:** installs for your user account, without administrator rights. To remove Voocl, go to **Settings → Apps → Installed apps**. You can also install it with [Scoop](https://scoop.sh):

  ```powershell
  scoop install https://github.com/sahaniindrajit/voocl/releases/latest/download/voocl.json
  ```

- **Linux:** needs a 64-bit Intel or AMD processor, and Ubuntu 24.04, Debian 13, Fedora 40 or something as new. It works in X11 sessions, and in Wayland sessions on GNOME 48, KDE Plasma 6 or newer. Debian, Ubuntu, Fedora and openSUSE get a package, which asks for your password. Other systems get an AppImage in `~/.local/bin`, which needs FUSE.
- **macOS:** needs macOS 12 or newer, on Apple silicon or Intel. After an update, [allow Accessibility again](docs/GUIDE.md#update-and-uninstall).

To remove Voocl on Linux or macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh -s -- --uninstall
```

</details>

The [user guide](docs/GUIDE.md) covers the setup, all shortcuts, and what to do when something doesn't work.

## Privacy

- Audio and text go only to the provider you choose. In Local mode they go nowhere.
- Recordings are never saved to disk. The history is text only, stays on your computer, and is deleted after 30 days unless you change that.
- API keys are kept in Windows Credential Manager, the macOS Keychain or your Linux keyring.
- Released versions look for updates on GitHub. Counting installs is off. If a version offers it, you can switch it on in Settings: then it sends a random ID, the version of Voocl and of your operating system once a day, and nothing else.

## Build it yourself

You need Go 1.26+, Node.js 22+ and a C compiler:

- **Windows:** `winget install BrechtSanders.WinLibs.POSIX.UCRT`, then open a new terminal.
- **Ubuntu 24.04 or newer:** `sudo apt install build-essential libgtk-4-dev libwebkitgtk-6.0-dev`
- **macOS:** `xcode-select --install`

```bash
go install github.com/wailsapp/wails/v3/cmd/wails3@v3.0.0

git clone https://github.com/sahaniindrajit/voocl
cd voocl
wails3 doctor   # checks your system for missing dependencies
wails3 build    # puts the app in bin/
```

`wails3 dev` runs it with hot reload.

## Contributing

Bug reports and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). [ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the code is organized, and the [roadmap](ROADMAP.md) shows what's next.

Voocl is written in [Go](https://go.dev) with [Wails](https://v3.wails.io), and its window in React and TypeScript with [shadcn/ui](https://ui.shadcn.com).

## Credits

Local transcription uses [Parakeet TDT 0.6B v2](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2) by NVIDIA, licensed under [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/). The [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) project (Apache-2.0) converted it to ONNX and runs it.

App logos belong to their owners. [Where the files come from](frontend/src/assets/apps/README.md).

## License

[GPL-3.0](LICENSE) © Indrajit Sahani
