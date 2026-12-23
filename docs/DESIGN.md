# Design

How Voocl's window looks, and why. The colors and sizes are in `frontend/src/index.css`.

## Idea

A quiet tool that stays out of the way, held to the standard of the best dictation apps. The window is a neutral frame: a sidebar on the canvas and one rounded panel that holds the page. Controls spend one color, a single blue accent, so what's chosen and what to press next stands out. Marks that aren't controls, such as the usage chart, the setup's progress and your voice, are in the logo's green. The one bold moment is the setup's welcome, where a small loop shows a spoken sentence, filler words and all, turning into clean text in a chat. The same struck-out filler words come back wherever Voocl shows what it took out: the first dictation and a dictation's details.

- **Home** greets you with when you last dictated, a card of three figures (28 px numbers, a 13 px line under each, 1 px rules between them, "This week" once at the card's top right), and the history as one list per day. An entry is one paragraph of at most two lines, its lines apart by a quiet " / ", then its time, app (medium) and words, with **Show more** and a chevron at the end of that line. Its actions (copy, paste again, more) are 28 px icon buttons over a fade at its right end when you point at it; copying turns Copy into a check and "Copied" for a moment. While the mode has no key, a banner across the page, on a faint amber tint with an amber outline and alert icon, says dictation is paused, with **Add key**. Before the first dictation the page says "Welcome to Voocl", the card is left out, and how to start is the main thing, with a box to try it in and three sentences to try; while paused, the card asks for the key first and its box is off.
- **Settings** has tabs at the top: General, Shortcuts, Transcription and About. Each is short. Controls on a row are 32 px with 14 px medium labels. Shortcuts are keys you click to record new ones (a fill only on hover), ending on the row's edge, with a "…" menu that appears left of them on the row's hover or focus, to add or remove one; an empty one is a 140 px dashed "Set shortcut". **Clear history** is an outline button with red text that asks first, with the count. The Advanced model names are ordinary setting rows.
- **Style, Dictionary and Snippets** are grouped lists: a titled group with an outline, rows separated by dividers, names on the left and controls on the right. Style and the mode are one kind of card: a radio, a title, one line on what it does and more under it. The Raw example is the plain sentence, filler words and all, without marks. While no app has its own style, the Apps group is a dashed "Add an app style" button. In Local mode, what needs AI stays in view, faded and off, with the reason next to the Apps title and an amber "Not in Local mode" on the Formal card. Snippets read from left to right, what you say, then what Voocl inserts, each on one line cut short with an ellipsis; the Dictionary starts with the word, and what it's also heard as follows in pencil. Both use columns shared by 36 px headings, the form and every line, 20 px in from the card; **Add word** next to the title opens the form on top and steps aside while it's open. Its hint on what's missing waits for a first try.
- **Usage** shows, for a period you pick, the time saved as the only large figure, a bar chart as the main thing (words by hour for today, per day otherwise), and dictations, words and cost as a row of three without a box. Bars are half their slot wide with rounded tops (4 px, 3 px when thin); nothing is drawn for a day or hour without words. The hours span the whole width, labelled every 6 hours from edge to edge, with "Now" under this hour.
- **Setup** shows one step at a time under a progress bar of four equal parts, at most 96 px from the top, with the same bar fixed at the window's bottom in every step (the canvas and a 1 px rule; a tall step scrolls under it): a note on the left, Back, Skip where allowed, and the main button, which is always there and only turns off. The microphone step shows your voice as a rolling wave of 3 px bars across the card, the mode step shows what each mode needs inside its card (the key field has **Paste** inside it, and says "Key works" before going on), the shortcut step is a small practice: "Press and hold" over large keys whose outline pulses slowly, or "Use … instead?" with both choices as buttons when other keys were pressed. The last step is one card with the sentence to read on top and the box it lands in below. Once you dictated, the card says "That's it, 0.8 s from speech to text" in green, what you said with the removed words struck through, and what Voocl wrote, large.

## Rules

- **Red means the microphone is live**, and marks what deletes: Delete and Remove turn red on hover or in a menu, Clear history has red text, and errors are red. Nothing decorative is red: struck words use pencil.
- **Green means it worked**, with a check: the shortcut was pressed, Voocl heard you, a key works. It's one family, from the logo's greens: `ok` for text and outlines, and the logo's green (`brand`, `brand-ink`) for what isn't a control: the usage chart, the setup's progress, the model download, your voice and the welcome's caret. No other green. Selection is never green, and success is never blue. Buttons, switches, radios, focus and selection stay blue.
- **Amber means something is missing**, such as a key to add, always as an alert icon with amber text: the same in the sidebar and the banner.
- Blue marks the main action, what's chosen, focus, and what's live. One filled button per view; disabled, it keeps its shape and blue at 45% with its white label, shows a not-allowed cursor, says why next to it (linked for screen readers) and comes back over 150 ms. A way past it, such as Skip, is a text button, so the two never look alike.
- Text links only open something else, such as a website or another page. Actions on a row are ghost buttons or items in a "…" menu.
- Groups have a 1 px outline, no shadows, and no lines inside lines: secondary containers get a quiet fill instead. Shadows only for what floats: menus, dialogs and messages, and a faint one under the panel in light mode.
- Chosen cards keep the panel's color with a 1.5 px blue outline and a 2.5% hint of blue (8% in dark). A choice that's off fades its icon, title, line and example alike to 55%; its reason, a 13 px amber chip, stays at full strength. Badges such as "Recommended" are a 9% ink tint with ink text at 80%, 12 px medium, the same on any card.
- Fields have one look in both themes and everywhere, search included: the panel's color, a quiet outline at rest (`field`, still 3:1), the darker `control` outline on hover and blue with a soft ring on focus. Secondary buttons and selects have the lighter `edge` outline.
- Words cleanup takes out are struck through the same way everywhere: pencil text, a 1.5 px pencil line, and "removed" for screen readers.
- Icons (lucide, 16 px, stroke 1.75) in the navigation, for actions, and one per mode, always with a label for screen readers.
- Shortcuts are shown as flat keys: an outline and a 2 px bottom edge, in five sizes: 20 px (12 px semibold) in the sidebar, 21 px in text, 24 px in instructions, 1.25 em of their own 0.8 em type in headings, on the text's baseline, and 52 px with a 1.5 px outline in the setup, where the outline pulses slowly toward blue while Voocl waits. Pressed right, they move down a pixel and back and turn green: a green outline and a 10% green tint, no ring. Other keys get a darker neutral outline; the card around them stays neutral.
- Things that open more (Advanced, "Can't hear anything?", "Use a preset") share one look: a 14 px label with a chevron after it, on the column's edge. Opened, the content scrolls fully into view.
- Actions for a history entry or a word are hidden until you point at it or reach it with the keyboard: icon buttons with tooltips, and a "…" menu for the rest.
- Page titles and section titles have one pattern each: the title with its controls centered on the title's line, and an optional line under it.
- Section titles and quiet text buttons sit on the column's edge, flush with the cards under them.
- Text is plain and short. Say what happens, in sentence case. Descriptions stay under about 60 characters. Errors say what to do next and appear where the problem is.
- Every target is at least 24 × 24 px. Focus shows a 2 px blue outline, on buttons too, only for the keyboard: focus the window moves by itself, such as to a step's main button, shows no ring until a key is pressed. Fields show a soft blue ring. A chart bar pointed at or focused keeps its color and gets a 2 px ring in the text's color, 1 px off, in both themes.
- Color mixes use OKLab, and the neutrals carry the accent's hue, so tints of blue never drift toward pink.
- Light and dark follow the system. The title bar has the color of the canvas (`desktop/window.go`).

## Type

[Inter](https://rsms.me/inter/), bundled with the app, with its single-storey a (`cv11`) and without the slashed zero. It's calm and very legible at small sizes. The scale has nine sizes and nothing else:

| Size | For |
|---|---|
| 12 px | Only keys in the sidebar, chips, badges, tooltips and the "You said" and "Voocl wrote" labels |
| 13 px | Meta: times and apps under an entry, timestamps, footnotes, column headers, chart labels, figure labels, the sidebar's status |
| 14 px | Setting descriptions and subtitles, history entries, controls on a row, disclosures |
| 15 px | Text and setting names |
| 17 px | Section titles |
| 20 px | Headlines inside cards |
| 24 px | Figures on Usage |
| 28 px | Page titles, the figures on Home |
| 32 px | The welcome and the time saved |

Weights are 450 for text and setting names, 500 for labels, controls and the chosen page in the navigation, and 600 for titles and buttons. Titles have a tracking of −0.015 em, large figures −0.02 em. Numbers are tabular only in figures, times and tables.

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
| `line` | Keycaps, filled search fields, the outline of a disabled main button | `#D2D4D8` | `#36383C` |
| `edge` | Outlines of buttons that aren't the main one: about 2.3–2.5:1 | `#A9ABAF` | `#56585C` |
| `field` | Outlines of fields at rest: 3:1 on paper and canvas | `#83868C` | `#696C71` |
| `control` | Outlines of fields on hover, the ring of a switch's knob: 3:1 on canvas, paper, wash and track | `#6F7278` | `#7D8086` |
| `track` | A switch that's off; its white knob has a `control` ring | `#CED1D6` | `#696C71` |
| `wash` | Hover and quiet fills, a disabled main button | `#EDEFF3` | `#212225` |
| `row-hover` | A list row that's pointed at | `oklch(0.955 0.006 265)` | white at 6% on `paper` |
| `nav-active` | The chosen page in the navigation, with a blue icon and a medium label | `rgb(15 23 42 / 0.06)` | `rgb(255 255 255 / 0.07)` |
| `badge` | Badges such as "Recommended", under ink text at 80% (8.8:1, 8.1:1) | `ink` at 9% | `ink` at 9% |
| `leaf` | The one accent: what's chosen, focus, progress | `#355EDD` | `#507CF7` |
| `leaf-solid` | Fills with white text, such as the main button | `#355EDD` | `#426CE5` |
| `brand` | The logo's green | `#0E5A46` | `#0E5A46` |
| `brand-ink` | Your voice, the welcome's caret: 3:1 on paper | `#23A873` | `#86E3B4` |
| `brand-solid` | Today's bar, the setup's progress, the model download: 3:1 on the canvas too | `#0E5A46` | `#86E3B4` |
| `bar` | Chart bars other than today: 3:1 on paper (3.03:1, 5.1:1), apart from today's (2.7:1, 2.2:1) | `#23A873` | `#2E9C6E` |
| `link` | Text links and blue text | `#2D54D3` | `#96B6FE` |
| `ok` | It worked: from the logo's greens, 4.8:1 on canvas, 5.7:1 on paper (11.4:1 in dark) | `#17754F` | `#86E3B4` |
| `warn` | Something is missing: 4.7:1 on canvas, 5.1:1 on its banner's tint | `#A84E07` | `#EEB154` |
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
| Logo with name: the mark and the drawn name "voocl" | The sidebar (24 px tall, the mark's left edge on the navigation's icons, 24 px above the first) and the welcome. The name is drawn, not set in a font |

The drawn name is lowercase, "voocl", only in the logo. In running text, titles and buttons the name is written "Voocl".

While Voocl listens, the Windows tray icon turns red (`#D92D20`) and gains a red dot at the bottom right, clear of the shapes, so it changes in shape as well as color. The Linux tray shows the small app icon on a red tile with both shapes white. The macOS menu bar shows icons in one color, so there it becomes a `#1E1F24` tile with the small icon's shapes cut out.

`build/appicon.icon` (Icon Composer, for macOS 26) is still the default Wails icon.
