# Design

How Voocl's window looks, and why. The colors and sizes are in `frontend/src/index.css`.

## Idea

A quiet tool that stays out of the way, held to the standard of the best dictation apps. The window is a neutral frame: a sidebar on the canvas and one rounded panel that holds the page. Color is spent in one place, a single blue accent, so what's chosen and what to press next stands out.

- **Home** greets you, shows the shortcut as keys, three numbers for the week and the history as one list per day.
- **Settings, Style, Dictionary and Snippets** are grouped lists: a titled group with an outline, rows separated by dividers, names on the left and controls on the right.
- **Setup** shows one step at a time, with a progress bar. The shortcut step is a small practice: you press the keys, and it lights them up.

## Rules

- **Red means the microphone is live or something went wrong.** Delete turns red only on hover.
- Blue marks the main action, what's chosen and focus. One filled button per view.
- Groups have a 12 px radius and a 1 px outline, no shadows. Shadows only for what floats: menus, dialogs and messages.
- Icons (lucide) only in the navigation and for row actions such as copy and paste, always with a label for screen readers.
- Shortcuts are shown as keys.
- Actions for a history entry or a word appear when you point at it or reach it with the keyboard.
- Text is plain and short. Say what happens, in sentence case. Errors say what to do next and appear where the problem is.
- Light and dark follow the system. The title bar has the color of the canvas (`desktop/window.go`).

## Type

[Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) by the Braille Institute, bundled with the app. It's made so that similar letters and digits can't be confused, which suits an app about checking what was understood. Sizes: 13, 15 and 17 px for text, 22 and 28 px for titles, with a line height of 24 px for texts. Titles are bold with slightly tight tracking; numbers are tabular.

## Colors

| Name | For | Light | Dark |
|---|---|---|---|
| `canvas` | Behind the panel, the sidebar | `#EFF0F2` | `#121314` |
| `paper` | The panel pages sit on | `#FDFDFE` | `#1B1C1E` |
| `ink` | Text | `#16181C` | `#EFF0F3` |
| `pencil` | Hints, times, secondary text | `#60636A` | `#9EA2A9` |
| `rule` | Dividers and group outlines | `#E1E3E6` | `#292A2D` |
| `line` | Field and control outlines | `#CFD1D5` | `#3B3D41` |
| `leaf` | The one accent: main buttons, what’s chosen, focus, the logo | `#355EDD` | `#88A7FD` |
| `wash` | Hover and quiet fills | `#F2F3F6` | `#242528` |
| `live` | Recording, errors | `#DB2B33` | `#FA6863` |

Text has a contrast of at least 4.5:1, outlines at least 3:1.

## Floating bar

Small and quiet, like a status light rather than a window: it should never cover what the user is writing. While listening it's a short pill with the red dot and a few level bars, 84 by 32 logical pixels. Hands-free adds only what's needed to stop: the time and two 22 px buttons. Notices grow to fit their text and shrink back. Sizes are in `internal/overlay/scene.go`, and `VOOCL_PREVIEW=bar.png go test -run TestPreview ./internal/overlay` draws every state.

## Sounds

The tones should feel like a soft tap, not an alert: low notes (nothing above E5), a pluck that dies away instead of a held beep, a little second harmonic for warmth, and a modest level. Start rises, stop falls, an error is one low note. SPEC.md §8 has the exact notes.

## Logo

Three sound level bars that end in a text cursor: what you say becomes text where the cursor is. `go run ./scripts/icons` draws the app and tray icons, and `frontend/src/components/mark.tsx` draws the same mark in the window. The app icon is the white mark on a blue tile. The tray icon is the mark alone and turns red while Voocl listens. The macOS menu bar shows icons in one color, so there the icon becomes a filled tile with the mark cut out.
