# Using Voocl

Voocl types what you say. Hold a shortcut, speak, let go, and the text appears where your cursor is, in any app.

- [Install](#install)
- [Set up](#set-up)
- [Dictate](#dictate)
- [Edit text by voice](#edit-text-by-voice)
- [Choose how text is cleaned up](#choose-how-text-is-cleaned-up)
- [Dictionary and snippets](#dictionary-and-snippets)
- [Shortcuts](#shortcuts)
- [Costs](#costs)
- [Privacy](#privacy)
- [When something doesn't work](#when-something-doesnt-work)
- [Update and uninstall](#update-and-uninstall)

## Install

### Windows

You need Windows 10 (version 1809 or newer) or Windows 11.

1. Press the Windows key, type `PowerShell` and press Enter.
2. Paste this line and press Enter:

   ```powershell
   irm https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.ps1 | iex
   ```

Voocl starts when it's done. It's installed for your user account only and needs no administrator rights. Releases aren't signed yet, so if you download `voocl.exe` with a browser instead, Windows may warn you about an unknown publisher.

### Linux

You need Ubuntu 24.04, Debian 13, Fedora 40 or something as new, with a 64-bit Intel or AMD processor.

Open a terminal, paste this line and press Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh
```

Debian, Ubuntu, Fedora and openSUSE get a package, which asks for your password. Other systems get an AppImage in `~/.local/bin`.

Voocl works in X11 sessions, and in Wayland sessions on GNOME 48, KDE Plasma 6 and newer. Older Wayland desktops don't let apps have shortcuts: sign out, click the gear or the session menu on the sign-in screen, and choose the session with **Xorg** or **X11** in its name.

On GNOME, the icon next to the clock needs the extension [AppIndicator](https://extensions.gnome.org/extension/615/appindicator-support/). Ubuntu comes with it. Without it, open Voocl from your apps.

### macOS

You need macOS 12 Monterey or newer, on Apple silicon or Intel.

Open **Terminal** (in Applications → Utilities), paste this line and press Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh
```

Voocl goes into Applications and starts. Its icon sits in the menu bar at the top of the screen, not in the Dock. During the setup, macOS asks you to allow **Accessibility** (see [Shortcuts](#on-macos)).

## Set up

The first start takes you through a few steps: a microphone test, the mode, a quick practice of your shortcut (press it once, or pick other keys) and a first dictation, with suggestions of what to say. Everything can be changed later in **Settings**.

**Pick a mode:**

| Mode | What happens to your speech | You need |
|---|---|---|
| **OpenAI** | OpenAI writes it down and cleans it up | An [OpenAI API key](https://platform.openai.com/api-keys) |
| **Claude** | It's written down on your computer. Only the text goes to Claude, for cleanup | An [Anthropic API key](https://platform.claude.com/settings/keys) |
| **Local** | Nothing leaves your computer. The text stays as you said it | Nothing |

Voocl understands English in all three.

An API key isn't the same as a ChatGPT or Claude subscription: you pay the provider for what you use, typically under $1 a month. Paste your key and Voocl checks and saves it right away, in the setup and in Settings alike; a key you type is saved with **Continue** in the setup, or **Save key** in Settings. Claude and Local mode download a speech model once, about 670 MB. The download starts as soon as you pick the mode and goes on in the background while you finish the setup. You can dictate once it's done: until then, the first dictation shows how far it got and lets you try as soon as it's ready, or you can skip it and try later; it keeps downloading. If the download was paused, **Resume download** there, on Home, or **Resume** in the sidebar picks it up again.

After setup the window closes and Voocl waits in the tray, next to the clock. Windows may hide the icon behind the **^** arrow; drag it out to always see it. Click it to open Voocl.

## Dictate

**Push-to-talk:** click into a text field, hold `Ctrl+Alt`, speak, and let go.

**Hands-free:** press `Ctrl+Alt+Space`, speak, and press it again when you're done. It stops by itself after 5 minutes.

**Change your mind:** press `Esc`. Nothing is pasted.

A small bar at the bottom of the screen shows that Voocl is listening. If you started with push-to-talk and want to keep going without holding the keys, press `Space`.

- **Paste it again:** `Alt+Shift+Z` pastes your last dictation once more.
- **Send a message right away:** switch on **Say “press enter” to send** in Settings. If you end with "press enter", Voocl presses it after the text.
- **Music while you dictate:** switch on **Mute other sounds while you dictate** in Settings.

## Edit text by voice

In OpenAI and Claude mode, Voocl can change text that's already there.

1. Select the text.
2. Hold `Alt+Shift+E` and say what to change: "make this shorter", "turn this into a list", "translate it into French".
3. Let go. The new text replaces the selection.

If it isn't what you wanted, `Ctrl+Z` brings the old text back in most apps.

## Choose how text is cleaned up

On the **Style** page:

- **Raw:** exactly as you said it.
- **Clean:** without filler words, repeats and corrections. "Tuesday, no wait, Thursday" becomes "Thursday".
- **Formal:** in complete, professional sentences.

Made a mistake? Say so and carry on: "scratch that", "no wait", "sorry, remove that" or "sorry, that's a mistake". Voocl leaves out what you took back. "Before breakfast, no, sorry, remove that, before lunch" becomes "before lunch", and "scratch that" after a whole sentence removes the sentence.

You can also give single apps their own style, such as Raw for a chat and Formal for email, have the text written in another language, and switch on programming terms, so "camel case user name" becomes `userName`.

In Local mode, Clean and Formal both remove filler words like "um" and "uh", words said twice by accident, broken-off starts and what you take back, and fix capital letters. Nothing else changes, because there is no AI. So Local mode only follows clear corrections: with a vague one, such as "never mind, let's do it differently", the words stay. Formal sentences, programming terms and other languages need OpenAI or Claude mode.

## Dictionary and snippets

**Dictionary:** click **Add word** and type a name or word Voocl gets wrong. If a word is always heard as something else, add that next to it under **Also heard as**, for example "super base" for `Supabase`.

**Snippets:** click **Add snippet**, then type a short phrase on the left and the longer text on the right, for example "my address". Snippets can have several lines (`Shift+Enter` starts a new one; `Enter` saves) and are inserted exactly as you wrote them, wherever you say the phrase in a dictation. Both lists apply in every mode, including Local.

`Esc` closes the form. If you delete one by accident, click **Undo** in the message that appears, or press `Ctrl+Z`.

## Home and Usage

**Home** shows today's words, your streak and your history. Copy a dictation with the button on its right, or point at it to paste it again; the **…** menu has its details, with what cleanup took out, and **Delete**, which you can undo for a few seconds, also with `Ctrl+Z`. `Ctrl+F` searches the history by text or by app.

**Usage** shows the time you saved, your words by day, a calendar of your days and the apps you dictate into. All of it is counted on your computer only.

## Light, dark and larger text

Voocl follows your system's theme. To keep it light or dark, choose it in **Settings › General**. On Windows, `Ctrl` with `+` and `-` makes everything in the window larger or smaller.

## Shortcuts

| Action | Shortcut |
|---|---|
| Dictate while holding | `Ctrl+Alt` |
| Start and stop hands-free | `Ctrl+Alt+Space` |
| Edit the selected text while holding | `Alt+Shift+E` |
| Paste the last dictation | `Alt+Shift+Z` |
| Copy the last dictation | Not set |
| Cancel | `Esc` |

Change them in **Settings → Shortcuts**: click a shortcut and press the new keys. Extra mouse buttons work too, and push-to-talk and hands-free can have more than one shortcut. Used to holding Ctrl and the Windows key? Choose it under **Presets** in Settings, Shortcuts.

### On Wayland

In a Wayland session your desktop decides which apps get shortcuts. During the setup, Voocl asks it, and it shows you two questions:

1. **Shortcuts** (GNOME: "Add Keyboard Shortcuts", KDE: "Global Shortcuts Requested"). Voocl suggests `Alt+Shift+D` for dictating, because a shortcut there needs a letter next to `Ctrl`, `Alt` or `Shift`. Change any of them right there, then click **Add** or **OK**.
2. **Remote control.** This lets Voocl press `Shift+Insert` to paste. On GNOME, turn on **Allow Remote Interaction** and click **Share**, and leave **Remember This Selection** on, or the desktop asks again every time. A sharing icon flashes in the top bar while Voocl pastes.

To change a shortcut later, open your desktop's settings: on GNOME, **Settings → Apps → Voocl**; on KDE, in System Settings under **Shortcuts**. Voocl's Settings shows the ones in use. `Esc` doesn't cancel on Wayland: click the ✕ on the floating bar.

On KDE Plasma, Voocl sees which app you're in, as on other systems. Other Wayland desktops keep that to themselves, so there one style applies everywhere and the history doesn't name the app.

### On macOS

The shortcuts use the same keys: `Ctrl` is Control, `Alt` is Option and `Win` is Command, so you dictate by holding **Control + Option**. Voocl shows them with the Mac's names.

macOS lets Voocl notice your shortcut and paste only with **Accessibility**. During the setup, click **Open System Settings**: under **Privacy & Security → Accessibility**, switch on **Voocl**. Voocl continues by itself. If you skip it, open **Settings** in Voocl later and click **Open System Settings** there.

## Costs

Voocl is free. In OpenAI and Claude mode you pay the provider directly, usually a fraction of a cent per dictation. The **Usage** page shows your words per day (by the hour for today) and an estimate for each period, and every entry in **History** shows its own. Local mode costs nothing.

## Privacy

- Your speech and text go only to the provider you chose. In Local mode they go nowhere.
- In Claude mode, Voocl may send the text so far when you pause, so the result is ready sooner. If you then cancel, that part can have reached Claude already.
- Recordings are never saved to disk. If a dictation fails, Voocl keeps that one recording in memory so that you can try again.
- The history is stored on your computer only, as text, for 30 days. Change that or clear it in **Settings**.
- The icons of the apps you dictate into come from the apps on your computer. Nothing is looked up online.
- API keys are stored in Windows Credential Manager, in the Keychain on a Mac, or on Linux in your keyring (GNOME Keyring, KWallet or KeePassXC).
- To edit a selection, Voocl lets the app copy it for a moment. If you use the clipboard history (`Win+V`), the selected text can show up there.
- Released versions look for updates on GitHub. Counting installs is off. If a version offers it, you can switch it on in **Settings**: then it sends a random ID, the version of Voocl and of your operating system once a day, and nothing else.

## When something doesn't work

**"Copied. Press Ctrl+V to paste."** There has to be an app to paste into, and Windows doesn't let Voocl type into apps that run as administrator. The text is on your clipboard.

**"Your OpenAI key was rejected."** Check that the key is complete and still active on the provider's website, then replace it in Settings.

**"Couldn't open your system's keyring."** Voocl keeps API keys there. On Linux, unlock it when your desktop asks, or install one, such as GNOME Keyring or KWallet. Local mode needs no key, so it works without a keyring.

**"OpenAI rate limit or quota reached."** Usually your account has no credit left. Add some on the provider's website, then press **Retry**: your recording is still there.

**"No microphone found", or nothing is written:** on Windows, open **Settings → Privacy & security → Microphone** and allow desktop apps to use it. On Linux, check the input in your sound settings. Then test it in Voocl's Settings.

**The shortcut does nothing:** another app may use it. Choose a different one in Settings. On Wayland, open Voocl's Settings: if something is missing, it says so, and **Ask now** asks your desktop again.

**"Copied. Press Command+V to paste." every time, on a Mac:** Voocl may not press keys. In System Settings, under **Privacy & Security → Accessibility**, switch on **Voocl**. If it's on already, switch it off and on again: macOS forgets it when an update replaces Voocl.

**"Copied. Press Ctrl+V to paste." every time, on Wayland:** Voocl may not press keys. Open Settings and click **Ask now**, then turn on **Allow Remote Interaction** and click **Share**.

**Anything else:** [report a problem](https://github.com/sahaniindrajit/voocl/issues) and attach the log files from `%LOCALAPPDATA%\Voocl\logs` (Linux: `~/.local/share/Voocl/logs`). They never contain your text or your keys.

## Update and uninstall

On Windows, and as an AppImage on Linux, Voocl downloads new versions by itself and installs them when you choose **Restart to update** in the tray menu. Running the install command again updates it too. The packages for Debian, Ubuntu, Fedora and openSUSE, and Voocl on a Mac, are only updated that way. After an update on a Mac, allow Accessibility again: macOS doesn't know the new version yet. In Voocl, open **Settings**, click **Open System Settings** and switch on **Voocl**.

To remove it on Windows, go to **Settings → Apps → Installed apps**, find Voocl and choose **Uninstall**. It asks whether to delete your settings, history and keys as well.

On Linux and macOS, run:

```bash
curl -fsSL https://raw.githubusercontent.com/sahaniindrajit/voocl/main/scripts/install.sh | sh -s -- --uninstall
```

Your settings, history and the speech model stay, and the script shows how to delete them.
