# Design

How Voocl's window looks, and why. The colors, sizes and radii are in `frontend/src/index.css`; this page has the ideas behind them.

## Idea

**You talk, Voocl cuts the noise, clean text comes out.** The window is a quiet sheet for the user's own words. It's neutral gray and near-black, and color is left to one thing: **the voice**. It has the green of the logo's text cursor, which is mint on dark. What was said is drawn in it, in the waveform of today, the bars and the calendar, and so are the live voice, the text cursor and the thin line through the words that cleanup took out.

It also marks what's on, chosen or done: a switch, a radio and its card's outline, a check. It's never a fill behind text: backgrounds, the sidebar and buttons are neutral. That keeps it fresh, and close to the logo.

Pages are made of cards of one kind, with a hairline around them. Most pages open with one **stage**: a dark card in both themes with the thing worth looking at, such as today's waveform or the time saved. There's never more than one on a page, and never a gradient.

Every page has to look finished with one day of use, not only with a year of it. A new user sees that first.

## Pages

- **Home** is the user's day. The stage has today's words as a waveform, with a bar for each hour. On a day without words yet it has a resting waveform and says how to start. Next to it are the streak with its calendar, the last 7 days and the apps they dictate into. Under it is the history: the newest dictation leads, larger, with its cut words struck through and **Copy** next to it, and the ones before it follow by day. Before the first dictation, the title says which keys to hold, and under it are a stage with the voice at rest over a box to try them in, and two sentences to say.
- **Dictionary** and **Snippets** are the same page: some of their own entries on the stage, as heard and as written, over a table of all of them. Pointing at a row shows its actions. Empty, one card says what the page is for, with examples on its stage and a way to start: the form in the Dictionary, four snippets to pick in Snippets.
- **Style** has a spoken sentence on the stage and a card for each style with what it makes of it, then the apps with a style of their own, then language and code.
- **Usage** has the time saved and the words as a chart on the stage, with the other figures in a card next to it. The period on top is only for that part. The calendar of days follows with the records, and then the apps. In the first four weeks the calendar is the last seven days in large strokes, next to the apps, here and on Home, and until the fourth month it's short, with the records next to it: never a field of empty days.
- **Settings** has four tabs, in the title's line. Each has titled cards with a row for each setting: its name, what it does if the name doesn't say it, and the control on the right.
- **Setup** uses the app's own window: the steps are where the navigation will be. The sound of the microphone and the keys to hold are on a stage.

## Rules

- **Ink** (near-black, near-white in dark) is the way on. One filled button per view.
- **Green** is the voice, and what's on, chosen or done. It's only ever a mark: a bar, a stroke, a line, a switch. **Amber** means something is missing, always with an icon, and a streak's flame is orange. **Red** means an error or what deletes.
- Today, or now, is the ink bar of a chart. The rest are green.
- Every chart says a value when it's pointed at and with the arrow keys, in one form: the words, then the day or hour, in a band over the plot, never over another bar. Screen readers get the same numbers.
- Numbers are only shown when they mean something: "—" stands in until then.
- An action never covers text. Row actions have a place of their own and are quiet at rest. Copy, paste and delete say what happened.
- Deleting a dictation, a word, a snippet or an app's style happens at once, with **Undo** for ten seconds, also with `Ctrl+Z`. Deleting the whole history asks first.
- The keyboard keeps its place: after a delete, a save or a cancel, the focus goes to what comes next, never to the top of the window.
- A control that's off says why next to it.
- Cards are `paper` with an outline, and all have the same corners and 20 px on their sides. Shadows are only for what floats. No card is inside another.
- The chosen card of several has an outline of 2 px in green and its radio filled, so color is never the only sign.
- What's typed in, picked from a list or pressed as a shortcut is a white box with an outline of 3:1. A button is a gray fill without one.
- Shortcuts are drawn as keys by one component, in running text, fields and the setup.
- Icons are [Phosphor](https://phosphoricons.com): regular in the navigation and on buttons, filled for the page that's open. Figures and the choice of a mode or a style have one too. A setting or a title has none. Never an icon alone without a name for screen readers and a tooltip.
- Apps are small tiles with their own icon, read from this computer. Without one, such as for dictations from before Voocl kept icons, they have the logo Voocl brings, or their first letter on a color: never a stand-in, and never another app's logo. An icon that's nearly all black or white gets a tile in the opposite tone. OpenAI and Claude have their logos in the list of modes. The files are in `frontend/src/assets/apps`, used as they are; black ones turn white in dark.
- Text is plain and short, in sentence case. A line of one clause has no period. Errors say what to do next, where the problem is.
- Every target is at least 24 by 24 px. The keyboard's focus is a 2 px outline in ink.
- Motion is short (100 to 250 ms) and says something: a check that pops in, a strike being drawn, the voice while it listens. Reduced motion stops all of it.
- High contrast themes keep every state: fills that carry meaning get the system's colors.

## Themes and sizes

The theme follows the system, or is always light or dark (Settings). Each theme is drawn on purpose: dark isn't light turned around. In dark, surfaces get lighter as they come closer, the accent is near-white with dark text on it, and the days go from dim to bright.

The window opens at 1040 by 720 and can be as small as 840 by 540. Pages go by the width of their own column: columns become lines where there's little room. With the window zoomed in (on Windows, `Ctrl` and `+`), the sidebar shows only its icons.

## Type

[Schibsted Grotesk](https://fonts.google.com/specimen/Schibsted+Grotesk) for everything, bundled with the app under the SIL Open Font License. One typeface in few sizes: the difference between a title and a label is size and weight, not another face. Texts with letters it lacks, such as Vietnamese, are in the system's font as a whole, so a word is never in two.

| Size | For |
|---|---|
| 12 px | Small keys, chart labels |
| 13 px | Hints, times, notes, column headings |
| 14 px | Controls, setting names, the navigation |
| 15 px | Text |
| 17 px | Titles of groups |
| 20 px | The setup's sentence to read |
| 24 px | Page titles, the newest dictation |
| 26 px | Figures |
| 32 px | The setup's titles |
| 40 px | The time saved |
| 52 px | The welcome's sentence |

Weights are 400 for text, 500 for labels, buttons and large sizes, and 600 for titles. Figures are proportional: this typeface's tabular ones leave gaps around a 1. A line of text is at most about 75 characters.

## Shape

| Radius | For |
|---|---|
| 4 and 5 px | Keys and chips |
| 7 px | Fields, buttons and the navigation |
| 9 px | What floats, and larger boxes |
| 10 px | Cards |

A row has 20 px on its sides; groups are 36 px or more apart.

## Colors

| Name | For | Light | Dark |
|---|---|---|---|
| `frame` | Behind the navigation, the title bar and the welcome | `#ECEBE9` | `#161615` |
| `page` | What a page is on | `#FDFDFC` | `#1D1D1C` |
| `paper` | Cards, fields, keys | `#FFFFFF` | `#252524` |
| `stage` | The dark card a page opens with | `#232322` | `#30302E` |
| `raised` | What floats: menus and lists | `#FFFFFF` | `#2D2D2B` |
| `ink` | Text | `#1F1F1E` | `#EEEDEB` |
| `pencil` | Secondary text | `#5E5D5A` | `#A9A8A4` |
| `rule` | Dividers | `#E9E8E6` | `#2F2F2D` |
| `outline` | The outline of cards | `#DCDBD8` | `#3A3A38` |
| `line` | Quiet lines, such as the edge of a key | `#D2D1CE` | `#484845` |
| `field` | The outline of fields, lists that open and shortcuts: 3:1 | `#8D8C88` | `#7D7C78` |
| `control` | An empty radio, a switch that's off: 3:1 | `#8D8C88` | `#7D7C78` |
| `wash` | Quiet fills | `#F4F4F2` | `#272726` |
| `hover` | A row that's pointed at | `#F6F6F4` | `#2B2B29` |
| `accent` | The way on, and the bar of a chart that's now | `#272725` | `#E9E8E5` |
| `on-accent` | Text on `accent` | `#FFFFFF` | `#181817` |
| `accent-off` | A main button that's off, with `accent-off-ink` on it | `#E1E0DD` | `#363634` |
| `voice` | The live voice, the bars of a chart or a share, the text cursor, a switch that's on, the chosen radio and card | `#23A873` | `#86E3B4` |
| `strike` | The line through what cleanup took out | `#23A873` | `#86E3B4` |
| `ok` | The check of what's done | `#148A5B` | `#86E3B4` |
| `flame` | A streak's flame | `#D9620C` | `#FF9A4D` |
| `mark` | What was searched for, in a text | `#FFE9A3` | `#5F4D14` |
| `track` | What the bar of a share lies on | `#EBE9E6` | `#383735` |
| `heat-1` | A day with a few words, up to `heat-4`. A day without any is a dot, so it differs in shape too | `#C4EAD9` | `#2B5241` |
| `heat-4` | A day with the most words | `#148A5B` | `#86E3B4` |
| `warn` | Something is missing, always with an icon | `#8F5200` | `#F2B45C` |
| `live` | Recording, errors, what deletes | `#B92A2A` | `#FF8278` |

The grays lean a little warm. The stage has the colors of dark in both themes. Text is at least 4.5:1 on what it's on, and outlines and marks that carry meaning at least 3:1.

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
