# Design

How Voocl's window looks, and why. The colors and sizes are in `frontend/src/index.css`.

## Idea

A quiet tool that stays out of the way, held to the standard of the best dictation apps. The window is a neutral frame: a sidebar on the canvas and one rounded panel that holds the page. Color is spent in one place, a single blue accent, so what's chosen and what to press next stands out. The one bold moment is the setup's welcome, where a small loop shows a dictation landing in a message.

- **Home** greets you with what you dictated today, one tinted card with the week's words, your speed and the time saved, and the history as one list per day.
- **Settings** has tabs at the top: General, Shortcuts, Transcription and About. Each is short. Shortcuts are pills you click to record new keys, with a "…" menu to add or remove one.
- **Style, Dictionary and Snippets** are grouped lists: a titled group with an outline, rows separated by dividers, names on the left and controls on the right. Dictionary and Snippets have column headings and an arrow from what's said to what's written; the first row adds a new line.
- **Usage** shows four figures for a period you pick: time saved, words, dictations and cost.
- **Setup** shows one step at a time under a progress bar of four equal parts. The microphone step shows your voice as a live wave, the mode step shows what each mode needs inside its card, the shortcut step is a small practice, and the last step has a sentence to read aloud.

## Rules

- **Red means the microphone is live or something went wrong.** Delete and Remove turn red only on hover or in a menu.
- **Green means it worked**, with a check: the shortcut was pressed, Voocl heard you, a key is saved. Selection is never green, and success is never blue.
- **Amber means something is missing or unexpected**, such as a key to add or other keys pressed.
- Blue marks the main action, what's chosen and focus. One filled button per view; disabled, it's the same blue at 45% and says why next to it.
- Text links only open something else, such as a website or another page. Actions on a row are ghost buttons or items in a "…" menu.
- Groups have a 1 px outline, no shadows, and no lines inside lines: secondary containers get a quiet fill instead. Shadows only for what floats: menus, dialogs and messages, and a faint one under the panel in light mode.
- Chosen cards keep the panel's color with a 1.5 px blue outline and a hint of blue.
- Icons (lucide) only in the navigation and for actions, always with a label for screen readers.
- Shortcuts are shown as keys.
- Actions for a history entry or a word are faint until you point at it or reach it with the keyboard.
- Text is plain and short. Say what happens, in sentence case. Descriptions stay under about 60 characters. Errors say what to do next and appear where the problem is.
- Every target is at least 24 × 24 px. Focus shows a 2 px blue outline; filled buttons and fields show a soft blue ring.
- Light and dark follow the system. The title bar has the color of the canvas (`desktop/window.go`).

## Type

[Inter](https://rsms.me/inter/), bundled with the app, with its single-storey a (`cv11`) and without the slashed zero. It's calm and very legible at small sizes. Sizes: 12, 13 and 15 px for text, 20 px for section titles and figures, 28 px for page titles, and 32 px for the welcome and the largest figure. Weights are 450 for text and 600 for titles, names and buttons. Titles have a tracking of −0.015 em. Numbers are tabular only in figures, times and tables.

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
| `line` | Outlines of buttons that aren't the main one | `#D2D4D8` | `#36383C` |
| `control` | Outlines of fields, switches that are off | `#9B9EA5` | `#606369` |
| `wash` | Hover and quiet fills | `#F1F2F5` | `#212225` |
| `leaf` | The one accent: main buttons, what's chosen, focus, the logo | `#355EDD` | `#507CF7` |
| `link` | Text links and blue text | `#2D54D3` | `#96B6FE` |
| `ok` | It worked | `#007E46` | `#59C886` |
| `warn` | Something is missing | `#A45E00` | `#EEB154` |
| `live` | Recording, errors | `#D72630` | `#FA6863` |

Text has a contrast of at least 4.5:1, with no transparency. Outlines of controls have at least 3:1. Main buttons have white text in both themes.

## Floating bar

Small and quiet, like a status light rather than a window: it should never cover what the user is writing. While listening it's a short pill with the red dot and a few level bars, 84 by 32 logical pixels. Hands-free adds only what's needed to stop: the time and two 22 px buttons. Notices grow to fit their text and shrink back. Sizes are in `internal/overlay/scene.go`, and `VOOCL_PREVIEW=bar.png go test -run TestPreview ./internal/overlay` draws every state.

## Sounds

The tones should feel like a soft tap, not an alert: low notes (nothing above E5), a pluck that dies away instead of a held beep, a little second harmonic for warmth, and a modest level. Start rises, stop falls, an error is one low note. SPEC.md §8 has the exact notes.

## Logo

Sound level bars that rise into a text cursor: what you say becomes text where the cursor is. The bars have the cursor's stroke width and grow to 7, 12 and 16 of its 21 units. `go run ./scripts/icons` draws the app and tray icons, and `frontend/src/components/mark.tsx` draws the same mark in the window. The app icon is the white mark on a tile with a 23% radius and a blue gradient from top (`#5B7CFF`) to bottom (`#3149D8`), with a faint light line along the top edge. The window uses the same tile. The tray icon is a version of the mark drawn for 16 × 16 pixels, with 2 px strokes on whole pixels. While Voocl listens it turns red and gets a dot in its corner, so it changes in shape as well as color. The macOS menu bar shows icons in one color, so there the icon becomes a filled tile with the mark cut out.
