# Design

How Voocl's window looks, and why. The colors and sizes are in `frontend/src/index.css`.

## Idea

A stenographer's pad. People have turned speech into text on one for a century: faint green paper that's easy on the eyes, dark ink, and one line down the page.

That line is the whole layout. It runs through every page:

- **Left, in the margin:** what something is, when it was said, or what you say.
- **Right, on the page:** the content, the control, or what Voocl writes.

So the history has times in the margin and texts on the page. The dictionary and snippets have what's said on the left and what's written on the right. Settings have names on the left and controls on the right.

## Rules

- **Red means the microphone is live or something went wrong.** Nothing else is red, also not "Delete".
- Green marks what can be clicked and what's chosen. The main action of a form is filled with ink.
- No cards, boxes, shadows or icons to decorate. Space and the line give structure. Shadows only for what floats: menus, dialogs and messages.
- Fields are a line to write on.
- Actions for a history entry or a word appear when you point at it or reach it with the keyboard.
- Text is plain and short. Say what happens, in sentence case. Errors say what to do next and appear where the problem is.
- Light and dark follow the system. The title bar has the color of the page (`desktop/window.go`).

## Type

[Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) by the Braille Institute, bundled with the app. It's made so that similar letters and digits can't be confused, which suits an app about checking what was understood. Three sizes: 13, 15 and 22 px, with a line height of 24 px for texts.

## Colors

| Name | For | Light | Dark |
|---|---|---|---|
| `paper` | Background | `#F1F5EF` | `#171D19` |
| `ink` | Text, main buttons | `#1C251F` | `#E2E8E1` |
| `pencil` | Names, hints | `#555F57` | `#9DA69D` |
| `rule` | The line | `#CFD8CE` | `#333C35` |
| `line` | Fields and outlines | `#7F8D82` | `#667268` |
| `leaf` | Links, what's chosen, focus | `#1A5B3A` | `#85D2A0` |
| `live` | Recording, errors | `#C72823` | `#F66E60` |

Text has a contrast of at least 4.5:1, outlines at least 3:1.

## Floating bar

Small and quiet, like a status light rather than a window: it should never cover what the user is writing. While listening it's a short pill with the red dot and a few level bars, 84 by 32 logical pixels. Hands-free adds only what's needed to stop: the time and two 22 px buttons. Notices grow to fit their text and shrink back. Sizes are in `internal/overlay/scene.go`, and `VOOCL_PREVIEW=bar.png go test -run TestPreview ./internal/overlay` draws every state.

## Sounds

The tones should feel like a soft tap, not an alert: low notes (nothing above E5), a pluck that dies away instead of a held beep, a little second harmonic for warmth, and a modest level. Start rises, stop falls, an error is one low note. SPEC.md §8 has the exact notes.

## Logo

Five sound level bars that hang from one line and form a V. `go run ./scripts/icons` draws the app and tray icons. In the window, the mark turns red while Voocl listens, and so does the tray icon. The macOS menu bar shows icons in one color, so there the icon becomes a filled tile with the bars cut out.
