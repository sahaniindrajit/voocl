# Design

How Voocl's window looks, and why. The colors, sizes and radii are in `frontend/src/index.css`; this page has the ideas behind them.

## Idea

**You talk, Voocl cuts the noise, clean text comes out.** The window shows that wherever it can, with three things taken from the logo:

- **The voice:** round bars around a middle line. They're Voocl's sign in the sidebar, today's words by the hour on Home, the live microphone in the setup, and the floating bar.
- **The strike:** words that cleanup took out stay visible, with a line in the voice's green through them. The newest dictation on Home, a dictation's details, the Style page, the welcome and the first dictation all use the same one.
- **The slant:** the days of the usage calendar lean like the logo's cursor.

The window is one dark green frame, the logo's forest green, with the page as a light sheet on it (a near-black one in dark). The frame is dark in both themes and the title bar has its color, so Voocl is recognizable from a small screenshot. On the page, color is rare: white cards, dark text, and green only for what's chosen, what to press, and data. The exception is the **stage**: one card a page in the frame's green, for the thing the page is about. It's today on Home, the time saved on Usage, the spoken sentence on Style, Voocl on About, and in the setup the live microphone and the keys to hold, and before the first dictation the box to try one in.

## Pages

- **Home** answers "what did I do today, and what did I say?" Its title is the answer: the time saved today. Today is on the stage, with the words as its only large number. Next to it is the streak, and in a wide window the last 7 days and the top three apps. The history follows, under a heading and a search that stay at the top. An entry starts with the app, the time, its words and how many were cut; the latest one with any shows the cut words in its text, larger, since it's what a picture of the window should say first. Before the first dictation, the page is a box to try one in.
- **Dictionary** is a table, because words are short and compared. **Snippets** are cards, because texts are long. Both start with some of the user's own entries on the stage, what goes in and larger what Voocl writes, so the page shows what it does. Empty, the stage has an example or ways to start.
- **Style** shows one spoken sentence, and what each style makes of it.
- **Usage** leads with the time saved. The period on top controls the first row only: the time saved with its chart, and four figures. Your year and the apps have their own periods, written on them.
- **Settings** has four tabs of setting rows: an icon, a name, what it does, and the control on the right. Where there's room, a group's name is on its left.
- **Setup** uses the app's own window: the steps are where the navigation will be.

## Rules

- **Green** is what's chosen, on, or the way on, and marks what worked, with a check. One filled button per view.
- **Amber** means something is missing, always with an icon. **Red** means the microphone is live, an error, or what deletes. **Orange** is the streak's flame.
- Today, or now, is the white bar of a chart. The rest are mint.
- Every chart says a value when it's pointed at and with the arrow keys, in one form: the words, then the day or hour, in a band over the plot, never over another bar. Screen readers get the same numbers.
- Numbers are only shown when they mean something: "—" stands in until then.
- An action never covers text. Row actions have a place of their own and are quiet at rest. Copy, paste and delete say what happened.
- Deleting a dictation, a word, a snippet or an app's style happens at once, with **Undo** for ten seconds, also with `Ctrl+Z`. Deleting the whole history asks first.
- The keyboard keeps its place: after a delete, a save or a cancel, the focus goes to what comes next, never to the top of the window.
- A control that's off says why next to it.
- Cards have a 1 px outline and a faint shadow in light, and a lit top edge in dark. Larger shadows are only for what floats. No card is inside another card.
- A chosen card has a 2 px green outline on a tint of green, and its radio is filled, so color is never the only sign.
- Shortcuts are drawn as keys by one component, in running text, fields and the setup.
- Icons are [Phosphor](https://phosphoricons.com): regular in the navigation and on buttons, filled for the page that's open, duotone beside a figure, a setting, a choice or a title. Never an icon alone without a name for screen readers and a tooltip.
- Apps are small tiles with their own icon, read from this computer. Without one, such as for dictations from before Voocl kept icons, they have the logo Voocl brings, or their first letter on a color: never a stand-in, and never another app's logo. An icon that's nearly all black or white gets a tile in the opposite tone. OpenAI and Claude have their logos on the mode cards. The files are in `frontend/src/assets/apps`, used as they are; black ones turn white in dark.
- Text is plain and short, in sentence case. A line of one clause has no period. Errors say what to do next, where the problem is.
- Every target is at least 24 by 24 px. The keyboard's focus is a 2 px green outline.
- Motion is short (100 to 250 ms) and says something: a check that pops in, a strike being drawn, the voice while it listens. Reduced motion stops all of it.
- High contrast themes keep every state: fills that carry meaning get the system's colors.

## Themes and sizes

The theme follows the system, or is always light or dark (Settings, or the button at the bottom of the sidebar). Each theme is drawn on purpose: dark isn't light turned around. In dark, surfaces get lighter as they come closer, the accent is the logo's mint with dark text on it, and the calendar goes from dim to bright.

The window opens at 1040 by 720 and can be as small as 840 by 540. The column is at most 1080 px wide, 1240 in a maximized window. Pages go by the width of their own column: side by side cards become rows, and the cards on the right of Home, which Usage has too, step aside. With the window zoomed in (on Windows, `Ctrl` and `+`), the sidebar shows only its icons.

## Type

[Funnel Display](https://fonts.google.com/specimen/Funnel+Display) for titles and large figures, [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk) for everything else, both bundled with the app under the SIL Open Font License.

| Size | For |
|---|---|
| 12 px | Keys, badges, tooltips, the calendar's labels |
| 13 px | Labels over groups, times, words and notes, chart labels |
| 14 px | Controls, descriptions, the navigation |
| 15 px | Text and setting names |
| 17 px | Section titles, words of the dictionary, the newest dictation |
| 20 px | Figures in a list |
| 26 px | Headlines inside cards, the figures on Usage |
| 32 px | Page titles |
| 40 px | The setup's titles |
| 56 px | The welcome and the time saved |

Weights are 430 for text, 540 for labels and 640 for titles and buttons. Figures are tabular.

## Shape

| Radius | For |
|---|---|
| 6 px | Keys and chips |
| 9 px | Fields, buttons and the navigation |
| 12 px | What floats, and larger controls |
| 14 px | Cards |
| 18 px | The page on the frame |

Cards have 20 px of padding and 16 px between them.

## Colors

| Name | For | Light | Dark |
|---|---|---|---|
| `frame` | Behind everything: the navigation, the title bar, the welcome. Dark in both themes | `#0C3B2F` | `#0A271F` |
| `stage` | The one card in full color on a page. On it, quiet text is white at 78%, bars are the logo's mint and the one that's now is white | `#0C3B2F` | `#12493A` |
| `page` | The sheet a page is on | `#F6F8F5` | `#0D1110` |
| `paper` | Cards, fields, lists | `#FFFFFF` | `#1F2725` |
| `raised` | What floats: menus and lists | `#FFFFFF` | `#2E3733` |
| `ink` | Text | `#111815` | `#EDF2EF` |
| `pencil` | Secondary text: about 7:1 on the page and cards | `#475349` | `#A7B3AC` |
| `rule` | Dividers inside a card | `#E8ECE8` | `#2E3834` |
| `outline` | The outline of cards | `#E1E6E2` | `#38443F` |
| `line` | Quiet lines, such as the edge of a key | `#CDD5D0` | `#3D4844` |
| `field` | The outline of fields and lists that open: 3:1. Pointed at, it's `pencil` | `#7F8B85` | `#74817B` |
| `control` | An empty radio, a switch that's off: 3:1 | `#86928C` | `#74817B` |
| `wash` | Quiet fills: tracks, keys, chips. Secondary buttons and the search have a clear green of their own, `fill` | `#EEF2EE` | `#2B3431` |
| `hover` | A row that's pointed at | `#F3F6F3` | `#252E2B` |
| `leaf` | What's chosen, on, or the way on | `#0E5A46` | `#86E3B4` |
| `on-leaf` | Text on `leaf` | `#FFFFFF` | `#06281F` |
| `tint` | Behind what's chosen, and behind something to say or try | `#E6F3EC` | `#142A23` |
| `tint-line` | The outline of `tint` | `#BFDFCE` | `#2A5443` |
| `voice` | The voice, the cursor and marks beside text: 3:1 | `#21A36F` | `#86E3B4` |
| `leaf-off` | A main button that's off, with `leaf-off-ink` on it: still green, so it doesn't look like a secondary one | `#D9E6E1` | `#2D4238` |
| `strike` | The line through what cleanup took out | `#1FA36F` | `#45B483` |
| `mark` | What was searched for, in a text | `#BFE8D2` | `#24654C` |
| `ok` | It worked | `#13704F` | `#86E3B4` |
| `track` | What the bar of a share lies on | `#DFE5E0` | `#35403C` |
| `heat-1` | A day with a few words, up to `heat-4` in one hue. A day without any is a dot in `control`, so it differs in shape too | `#5FAE86` | `#377F65` |
| `heat-4` | A day with the most words | `#0C4A39` | `#9AEAC2` |
| `warn` | Something is missing, always with an icon | `#8F5200` | `#F2B45C` |
| `live` | Recording, errors, what deletes | `#C62F2F` | `#FF8278` |
| `flame` | The streak, and nothing else | `#D9620C` | `#FF9A4D` |

Text is at least 4.5:1 on what it's on, and outlines and marks that carry meaning at least 3:1.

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
| Logo with name: the mark and the drawn name "voocl" | The sidebar (the mark 20 px tall) and the welcome (36 px); in a zoomed-in window the sidebar has the mark alone. The gap is 0.35 of the mark's height and the mark is centered on the name's x-height. The name is drawn, not set in a font |

The drawn name is lowercase, "voocl", only in the logo. In running text, titles and buttons the name is written "Voocl".

While Voocl listens, the Windows tray icon turns red (`#D92D20`) and gains a red dot at the bottom right, clear of the shapes, so it changes in shape as well as color. The Linux tray shows the small app icon on a red tile with both shapes white. The macOS menu bar shows icons in one color, so there it becomes a `#1E1F24` tile with the small icon's shapes cut out.

`build/appicon.icon` (Icon Composer, for macOS 26) is still the default Wails icon.
