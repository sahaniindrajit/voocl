# Design

How Voocl's window looks, and why. The colors and sizes are in `frontend/src/index.css`.

## Idea

A quiet tool that stays out of the way, held to the standard of the best dictation apps. The window is a neutral frame: a sidebar on the canvas and one rounded panel that holds the page. Color is spent in one place, a single blue accent, so what's chosen and what to press next stands out. The one bold moment is the setup's welcome, where a small loop shows a spoken sentence, filler words and all, turning into clean text in a chat. The same struck-out filler words come back wherever Voocl shows what it took out: the Raw style, the first dictation and a dictation's details.

- **Home** greets you with what you dictated today and the time it saved, a quiet strip between two hairlines with the week's words, your speed and the time saved, each with a line of context, and the history as one list per day. A dictation's actions (copy, paste again, more) appear over a fade at its right end when you point at it. Before the first dictation the strip is left out, and how to start is the main thing, with a box to try it in.
- **Settings** has tabs at the top: General, Shortcuts, Transcription and About. Each is short. Shortcuts are pills you click to record new keys, with a "…" menu to add or remove one.
- **Style, Dictionary and Snippets** are grouped lists: a titled group with an outline, rows separated by dividers, names on the left and controls on the right. Style and the mode are one kind of card: a radio, a title, one line on what it does and more under it. Dictionary and Snippets read from left to right, what's said, an arrow, what's written, in columns shared by the headings, the form and every line; **Add word** next to the title opens the form on top.
- **Usage** shows, for a period you pick, the time saved as the only large figure, a bar chart of words per day as the main thing, and dictations, words and cost as a row of three without a box, labels above the numbers.
- **Setup** shows one step at a time under a progress bar of four equal parts, with the same bar at the bottom in every step: a note on the left, Back, Skip where allowed, and the main button, which is always there and only turns off. The microphone step shows your voice as a live wave, the mode step shows what each mode needs inside its card, the shortcut step is a small practice on a stage of fixed height, and the last step is one card with the sentence to read on top and the box it lands in below.

## Rules

- **Red means the microphone is live or something went wrong.** Delete and Remove turn red only on hover or in a menu.
- **Green means it worked**, with a check: the shortcut was pressed, Voocl heard you, a key is saved. Selection is never green, and success is never blue.
- **Amber means something is missing or unexpected**, such as a key to add or other keys pressed.
- Blue marks the main action, what's chosen, focus, and what's live or in progress. One filled button per view; disabled, it stays blue at 40% opacity, so it still reads as the next step, and says why next to it.
- Text links only open something else, such as a website or another page. Actions on a row are ghost buttons or items in a "…" menu.
- Groups have a 1 px outline, no shadows, and no lines inside lines: secondary containers get a quiet fill instead. Shadows only for what floats: menus, dialogs and messages, and a faint one under the panel in light mode.
- Chosen cards keep the panel's color with a 1.5 px blue outline and a 2.5% hint of blue.
- Fields have a quiet outline at rest (`field`, still 3:1), the darker `control` outline on hover and blue with a soft ring on focus. Secondary buttons have the lighter `edge` outline. Search and the shortcut recorder are filled with `wash` instead.
- Words cleanup takes out are struck through the same way everywhere: pencil text, a 1.5 px line in red at 65%, and "removed" for screen readers.
- Icons (lucide, 16 px, stroke 1.75) in the navigation, for actions, and one per mode, always with a label for screen readers.
- Shortcuts are shown as keys in three sizes: 21 px in text, 24 px in headings and instructions, 52 px in the setup, where their bottom edge pulses while Voocl waits. Whether they were pressed right shows as a green or amber edge with a soft glow and a line of text; the card around them stays neutral.
- Actions for a history entry or a word are hidden until you point at it or reach it with the keyboard: icon buttons with tooltips, and a "…" menu for the rest.
- Page titles and section titles have one pattern each: the title with its controls centered on the title's line, and an optional line under it.
- Section titles and quiet text buttons sit on the column's edge, flush with the cards under them.
- Text is plain and short. Say what happens, in sentence case. Descriptions stay under about 60 characters. Errors say what to do next and appear where the problem is.
- Every target is at least 24 × 24 px. Focus shows a 2 px blue outline, on buttons too, only for the keyboard; fields show a soft blue ring.
- Color mixes use OKLab, and the neutrals carry the accent's hue, so tints of blue never drift toward pink.
- Light and dark follow the system. The title bar has the color of the canvas (`desktop/window.go`).

## Type

[Inter](https://rsms.me/inter/), bundled with the app, with its single-storey a (`cv11`) and without the slashed zero. It's calm and very legible at small sizes. The scale has eight sizes and nothing else: 12, 13 and 14 px for small text, labels and history entries; 15 px for text; 17 px for section titles; 20 px for headlines inside cards and figures on Home; 28 px for page titles; 32 px for the welcome and the time saved. Weights are 450 for text, 500 for row names and labels, and 600 for titles and buttons. Titles have a tracking of −0.015 em. Numbers are tabular only in figures, times and tables.

## Shape

| Radius | For |
|---|---|
| 6 px | Keys, chips, menu items |
| 8 px | Fields, buttons, navigation items |
| 12 px | Cards and groups |
| 16 px | The panel and dialogs |

## Colors

| Name | For | Light | Dark |
|---|---|---|---|
| `canvas` | Behind the panel, the sidebar | `#EAEBEE` | `#101012` |
| `paper` | The panel pages sit on, cards | `#FFFFFF` | `#18191C` |
| `ink` | Text | `#14161A` | `#F1F2F4` |
| `pencil` | Hints, times, secondary text, placeholders | `#5D6067` | `#A1A5AB` |
| `rule` | Dividers and group outlines | `#E1E3E6` | `#27292C` |
| `line` | Keycaps, filled search fields | `#D2D4D8` | `#36383C` |
| `edge` | Outlines of buttons that aren't the main one | `#BCBEC2` | `#404246` |
| `field` | Outlines of fields at rest, switches that are off: 3:1 on paper | `#8E9196` | `#696C71` |
| `control` | Outlines of fields on hover, and on the canvas: 3:1 on canvas, paper and wash | `#83868C` | `#7D8086` |
| `wash` | Hover and quiet fills | `#EDEFF3` | `#212225` |
| `nav-active` | The chosen page in the navigation | `#DADCE0` | `#232427` |
| `leaf` | The one accent: what's chosen, focus, progress | `#355EDD` | `#507CF7` |
| `leaf-solid` | Fills with white text, such as the main button | `#355EDD` | `#426CE5` |
| `bar` | Chart bars other than today: 3:1 on paper | `#7792D2` | `#4F67A0` |
| `link` | Text links and blue text | `#2D54D3` | `#96B6FE` |
| `ok` | It worked | `#007B43` | `#59C886` |
| `warn` | Something is missing | `#945000` | `#EEB154` |
| `live` | Recording, errors | `#D72630` | `#FA6863` |

Text has a contrast of at least 4.5:1, with no transparency. Outlines of controls have at least 3:1. Main buttons have white text in both themes.

## Floating bar

Small and quiet, like a status light rather than a window: it should never cover what the user is writing. While listening it's a short pill with the red dot and a few level bars, 84 by 32 logical pixels. Hands-free adds only what's needed to stop: the time and two 22 px buttons. Notices grow to fit their text and shrink back. Sizes are in `internal/overlay/scene.go`, and `VOOCL_PREVIEW=bar.png go test -run TestPreview ./internal/overlay` draws every state.

## Sounds

The tones should feel like a soft tap, not an alert: low notes (nothing above E5), a pluck that dies away instead of a held beep, a little second harmonic for warmth, and a modest level. Start rises, stop falls, an error is one low note. SPEC.md §8 has the exact notes.

## Logo

A quotation mark and a slanted text cursor that together make a V: what you said, where you type. The shapes are the designer's SVG files, used exactly as given: never redrawn, rotated or stretched, and with no gradients or effects. `scripts/icons/logo.go` holds them, and `go run ./scripts/icons` renders every icon from them; `frontend/src/components/mark.tsx` draws the same shapes in the window.

| Use | Hex |
|---|---|
| The tile | `#0E5A46` |
| Quote and cursor on the tile or a dark background | `#FFFFFF`, `#86E3B4` |
| Quote and cursor on a light background | `#0E5A46`, `#23A873` |
| The name "voocl" on a light, dark background | `#15161A`, `#FFFFFF` |
| The tray icon on a light, dark taskbar | `#1E1F24`, `#F3F4F6` |
| Recording only; never the normal logo | `#D92D20` |

| Version | Where |
|---|---|
| App icon: the white quote and light green cursor on the green tile, with a 23% corner radius | 32 px and larger: `build/appicon.png` (1024 px, also the source of the macOS `.icns`), the Linux icon (`.png` and `.svg`), the Windows `.ico` from 32 px, the About page |
| Small app icon: the same with thicker shapes, so they stay apart | 24 px and smaller: the Windows `.ico` at 16, 20 and 24 px, and the Linux tray (`tile.png`) |
| Tray icon: the shapes alone in one color, no tile | Windows tray: `tray-dark.png` (`#1E1F24`) on a light taskbar, `tray-light.png` (`#F3F4F6`) on a dark one. macOS menu bar: `tray-dark.png` as a template, which macOS colors |
| Logo with name: the mark and the drawn name "voocl" | The sidebar and the welcome. The name is drawn, not set in a font |

While Voocl listens, the Windows tray icon turns red (`#D92D20`) and gains a red dot at the bottom right, clear of the shapes, so it changes in shape as well as color. The Linux tray shows the small app icon on a red tile with both shapes white. The macOS menu bar shows icons in one color, so there it becomes a `#1E1F24` tile with the small icon's shapes cut out.

`build/appicon.icon` (Icon Composer, for macOS 26) is still the default Wails icon.
