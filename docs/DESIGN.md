# Design

How Voocl's window looks, and why. The colors and sizes are in `frontend/src/index.css`.

## Idea

A quiet tool that stays out of the way, held to the standard of the best dictation apps. The window is a neutral frame: a sidebar on the canvas and one rounded panel that holds the page. Controls spend one color, a single blue accent, so what's chosen and what to press next stands out. Marks that aren't controls, such as the usage chart, the setup's progress and your voice, are in the logo's green. The one bold moment is the setup's welcome, where a small loop shows a spoken sentence, filler words and all, turning into clean text in a chat. The same struck-out filler words come back wherever Voocl shows what it took out: the first dictation and a dictation's details.

- **Home** greets you with when you last dictated, a card of three figures that look alike (24 px numbers, a 13 px line under each, 1 px rules between them, "This week" in a row of its own over them, 13 px medium pencil, 16 px above them, 20 px in from every edge; the chart is on Usage), and the history as one list per day. An entry shows its own line breaks, at most two lines and no blank ones, then its time, app (medium) and words, all pencil, with **Show more** (ink at 80%, underlined on hover) and a chevron at the end of that line. Its actions (copy, paste again, more) are 32 px icon buttons 4 px apart with tooltips ("Copy", "Paste again", "More") on hover and focus, at the right end of that same line, so they never cover the text; copying turns Copy into a check and "Copied" for a moment. While the mode has no key, a card like the others under the greeting, with an amber alert icon, says dictation is paused, with **Add key**. Before the first dictation the page says "You’re set up", the card is left out, and how to start is the main thing, with a box to try it in and three sentences to try, the first shown with its filler words struck and then as Voocl writes it; under the card, two compact cards (56 px, an icon, a title and why) lead to the Dictionary and Snippets. While paused, the box is off, says "Add your OpenAI key to try it here", and the heading stays the same.
- **Settings** has tabs at the top: General, Shortcuts, Transcription and About. Each is short. Section titles are 17 px, 12 px over their card and 40 px apart. Every control on the right of a row is 240 px wide: selects, fields and shortcuts. A shortcut is a field holding its keys, with a pencil on hover; click it to record new ones; an empty one says "Not set" in the same field. A "…" menu, 24 px like the pencil and 4 px right of it, appears inside the field's right edge on the row's hover or focus, to add or remove one; nothing shows outside the field. **Clear history** has its own row, a plain outline button that asks first, with the count. The microphone's **Test** is a ghost button with a microphone, left of its select. The Advanced model names are ordinary setting rows.
- **Style, Dictionary and Snippets** are grouped lists: a titled group with an outline, rows separated by dividers, names on the left and controls on the right. Style and the mode are one kind of card: a radio, a title, one 13 px line on what it does and more under it. Each style shows the same sentence as a preview in a quiet inset: Raw as spoken, Clean with the filler words struck through, Formal rewritten. The mode cards that aren't chosen show only their title and that line, so all three and the chosen one's key fit in the setup. **Add an app** is a quiet text button with a plus on the right of the Apps title; with no app styles, the group holds one muted row. Style cards have 16 px above and below, with the preview 6 px under their line; an app's select is 240 px, like every select, and its × shows on hover or focus. In Local mode, what needs AI stays in view and readable, with only its controls at 45%; each such section keeps its own description and adds a second muted line with an info icon that says why, with **Change mode**, and the Formal card has a neutral "Not in Local mode" badge. Snippets read from left to right, what you say (14 px medium) then what Voocl inserts (14 px pencil); the Dictionary starts with the word, and what it's also heard as follows in pencil, or a pencil dash ("none" for screen readers). Every value is on one line, cut short with an ellipsis, and 72 px stay free for the actions on every line. One muted line under each list says how it works: the Dictionary applies in every mode, including Local; a snippet's words work anywhere in a dictation. Both use columns shared by 36 px headings, the form and every line, 20 px in from the card; **Add word** next to the title opens the form on top and steps aside while it's open. The form's second field reaches the card's inner edge; the snippet's text starts one line tall (32 px) and grows; under them, 12 px down, the hint and the buttons share a row, and while Add is off the hint says why.
- **Usage** shows, for a period you pick, the time saved as the only large figure, with how it compares with the 7 or 30 days before, or "Not enough history to compare", on a line that's kept in every period so nothing moves, a bar chart as the main thing (words by hour for today, per day otherwise), and dictations, words and cost in the same card as on Home. Bars are half their slot wide with rounded tops (4 px, 3 px when thin); nothing is drawn for a day or hour without words, or for hours to come. The hours span the whole width, labelled every 6 hours from edge to edge ("12 AM" at both ends), with a dashed line through this hour and "Now" under it. A bar's words show 6 px over the plot's top line, in 40 px kept for them, so they never cover a taller bar.
- **Setup** shows one step at a time under a progress bar of four equal parts, 72 px from the top in every step and state, with the same bar fixed at the window's bottom (the canvas and a 1 px rule). Only the step between them scrolls, fading out over 24 px above the bar while there's more. The bar has a note on the left, then Skip where allowed (a ghost button), Back and the main button, which is always there and only turns off, saying why, so no button ever moves. The last part of the progress fills, over 250 ms, only once the first dictation worked. The welcome stays centered, with the demo's floating bar 12 px under its card, the same near-black in both themes. The microphone step shows your voice as a rolling wave of 3 px bars across the card, older sound fading to the left, with "Can't hear anything?" right under it and the microphone below; the mode step shows each mode's cost on every card and, inside the chosen one under dividers, its key and the speech model (a 4 px bar, "214 of 670 MB · 31%" and a 32 px pause button); the shortcut step is a small practice: the heading, the large keys and the line under them stay at the same place in every state. "Press and hold" is over neutral keys that turn green one by one as they're held, while the line says what's left ("Now add Alt", "Keep holding… now let go"); once done, the heading says "Nice". When other keys were pressed it asks "Use these keys instead?" over them, neutral, with "You pressed … · Expected …" and both choices as buttons. The last step is one card with the sentence to read on top and the box it lands in below, which shows a small ink wave inside its red outline while you speak and "Cleaning up…" over two shimmering lines after. Once you dictated, the card says "That's it, 0.8 s from speech to text" in green, what you said with the removed words struck through as you watch, and then what Voocl wrote, large; under the card, a one-line card with the tray icon says where Voocl lives.

## Settled decisions

These came out of the design reviews and aren't reopened without a reason:

- **Line breaks:** history entries show their real line breaks, without blank lines, at most two lines until **Show more**. A value shown on one line, such as a snippet's text, marks a break with a 14 px return arrow (lucide's `CornerDownLeft`) in pencil at 70%, 2 px either side, read as "new line". No ↵ character anywhere.
- **Chart emphasis:** today, or this hour, is the strongest green of the theme (`brand-solid`); the bars before it are clearly weaker in both themes. Pointing at a bar fades the others to 35% of their own color.
- **Footers never move:** every setup step's bar has the same buttons in the same places in every state: Skip (where allowed) left of Back, Back left of the main button, which is always there and off with a reason until it's ready.
- **Control heights:** in a panel, buttons, fields and selects are 32 px (14 px text), including Add word, Add snippet and Save key. 36 px only for the setup's bar, the welcome's button and dialogs.
- **Lockup:** the sidebar's mark is 22 px tall, its left edge on the icons' column, 24 px above Home.

## Rules

- **Red means the microphone is live**, and marks what deletes: Delete and Remove turn red on hover or in a menu, and errors are red. Nothing decorative is red: struck words use pencil. Clear history is a plain outline button; its dialog has Cancel focused and a blue button that says what it deletes, "Delete 214 dictations".
- **Green means it worked**, with a check: the shortcut was pressed, Voocl heard you, a key is saved. It's one family, from the logo's greens: `ok` for text and outlines, and the logo's green (`brand`, `brand-ink`) for what isn't a control: the usage chart, the setup's progress, the model download, your voice in the microphone step, the welcome's caret and the sidebar's Ready dot (`brand-ink`, which at 8 px reads as green where the darker `ok` reads as black). Your voice in the try-it box is ink, inside the red outline of the live microphone. No other green. Selection is never green, and success is never blue. Buttons, switches, radios, focus and selection stay blue.
- **Amber means something is missing**, such as a key to add, always as an alert icon with amber text: the same in the sidebar and the banner.
- Blue marks the main action, what's chosen, focus, and what's live. One filled button per view; disabled, it keeps its shape and is at 55% opacity over whatever it sits on, with its white label, shows a not-allowed cursor, says why next to it (linked for screen readers) and comes back over 150 ms. A way past it, such as Skip, is a text button, so the two never look alike.
- Text links only open something else, such as a website or another page. Actions on a row are ghost buttons or items in a "…" menu.
- The sidebar's status is one outlined card (`frame`, no fill), 12 px by 14 px inside, in two treatments only: the state in 13 px medium ink ("Ready · OpenAI", or amber with an alert icon), and under it, at the same inset in every state, 12 px pencil with the keys or "Fix in Settings".
- Dialogs are 400 px wide: the title 17 px semibold, the description 14 px pencil 8 px under it, and 24 px before the buttons.
- Groups have a 1 px outline and no lines inside lines: secondary containers get a quiet fill instead. In light mode cards and groups sit on a faint shadow (`card`, 0 1px 2px at 4%); in dark they have none. Bigger shadows only for what floats: menus, dialogs and messages.
- Chosen cards keep the panel's color with a 1.5 px blue outline and a 6% tint of blue (8% in dark). A choice that's off keeps its title and lines readable and fades only its radio, and its preview, to 45%; its reason is a neutral badge. Badges such as "Recommended" are a 9% ink tint with ink text at 80%, 12 px medium, the same on any card.
- Controls have one outline at rest, `field`, at about 3:1 on paper and no more, so nothing looks focused before it is: fields, selects, text areas, search and secondary buttons alike. Hover darkens it to `control`; focus is a 2 px solid blue ring (the 1 px outline turned blue plus 1 px around it), with no soft halo.
- Adding has three forms: on a page, an outlined button next to the title ("+ Add word"); in a section, a quiet text button with a plus on the right of its title; and an empty list is one muted row inside its group. No dashed boxes.
- Line breaks in a text shown on one line are a small return arrow in pencil at 70%, read as "new line".
- Words cleanup takes out are struck through the same way everywhere, by one component: pencil text, a 1.5 px pencil line, which can be drawn as you watch, and "removed" for screen readers.
- Icons (lucide, 16 px, stroke 1.75) in the navigation, for actions, and one per mode, always with a label for screen readers.
- Shortcuts are shown as flat keys: an outline and a 2 px bottom edge, in four sizes: 21 px (12 px) in text and the sidebar, 24 px in instructions, 1.3 em of their own 0.8 em type in headings, raised 0.1 em, and 52 px with a 1.5 px outline in the setup, where they wait neutral, on the quiet fill. In headings they're 24 px with 15 px text, centered on the line and down 1 px. Each large key turns green as it's held: a green outline and a 10% green tint, no ring; once the shortcut is done they move down a pixel and back. Other keys than expected stay neutral, like waiting ones; the card around them stays neutral.
- Things that open more (Advanced, "Can't hear anything?", "Use a preset") share one look: a 14 px label with a chevron after it, on the column's edge. Opened, the content scrolls fully into view.
- Actions for a history entry or a word are hidden until you point at it or reach it with the keyboard: icon buttons with tooltips, and a "…" menu for the rest.
- Page titles and section titles have one pattern each: the title with its controls centered on the title's line, and an optional line under it.
- Section titles and quiet text buttons sit on the column's edge, flush with the cards under them.
- Text is plain and short. Say what happens, in sentence case. Descriptions stay under about 60 characters. Errors say what to do next and appear where the problem is.
- Every target is at least 24 × 24 px. Focus shows a 2 px blue outline, on buttons too, only for the keyboard: focus the window moves by itself, such as to a step's main button, shows no ring until a key is pressed. Fields show the same 2 px blue. Pointing at a chart bar fades the others to 35% over 150 ms and shows its words; a bar reached with the keyboard gets a 2 px ring in the text's color, 1 px off, in both themes. Today, or this hour, is the full `brand-solid` green and the bars before it weaker, in both themes.
- Color mixes use OKLab, and the neutrals carry the accent's hue, so tints of blue never drift toward pink.
- Light and dark follow the system. The title bar has the color of the canvas (`desktop/window.go`).

## Type

[Inter](https://rsms.me/inter/), bundled with the app, with its single-storey a (`cv11`) and without the slashed zero. It's calm and very legible at small sizes. The scale has nine sizes and nothing else:

| Size | For |
|---|---|
| 12 px | Keys, badges, tooltips, the second line of the sidebar's status, the Usage footnote and the "Voocl wrote" label |
| 13 px | Meta: times and apps under an entry, timestamps, footnotes, column headers, chart labels, figure labels, the labels over groups ("This week", "Try saying", the days of the history), the first line of the sidebar's status |
| 14 px | Setting descriptions and subtitles, history entries, controls on a row, disclosures |
| 15 px | Text, setting names and what you said in the setup |
| 17 px | Section titles |
| 20 px | Headlines inside cards |
| 24 px | Figures on Usage |
| 28 px | Page titles, the figures on Home |
| 32 px | The welcome and the time saved |

Weights are 450 for text and setting names, 500 for labels, controls and the chosen page in the navigation, and 600 for titles and buttons. Titles have a tracking of −0.015 em, large figures −0.02 em. Titles of 24 px and more (page titles, the welcome, the setup's steps) use Inter's display cut, its optical size at 32, at 600 and −0.025 em (`type-display`). Numbers are tabular only in figures, times and tables.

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
| `canvas` | Behind the panel, the sidebar: a true grey, so the panel reads white | `#EDEDED` | `#101012` |
| `paper` | The panel pages sit on, cards; in dark lifted off the canvas, with a white 8% outline and a 4% highlight on top | `#FFFFFF` | `#1C1D21` |
| `ink` | Text | `#14161A` | `#F1F2F4` |
| `pencil` | Hints, times, secondary text, placeholders | `#5D6067` | `#A1A5AB` |
| `rule` | Dividers and group outlines | `#DEDFE4` | `#2B2D30` |
| `line` | Keycaps, the empty parts of bars | `#D2D4D8` | `#393A3E` |
| `field` | The one outline of controls at rest: fields, selects, text areas, secondary buttons, a switch that's off. 3.05:1 on paper (3.06:1 in dark), and no more | `#919499` | `#67696E` |
| `control` | Outlines of controls on hover, and of fields on the canvas: 4.1:1 on canvas (4.6:1 on paper in dark) | `#6F7278` | `#83868C` |
| `track` | A switch that's off, inside a `field` outline (the outline gives it 3:1; the fill is 2.2:1 on paper) | `#AEB1B6` | white at 14% |
| `knob` | A switch's knob while it's off | `#FFFFFF` | white at 90% |
| `wash` | Hover and quiet fills, waiting keys, previews | `#EDEFF3` | `#242629` |
| `row-hover` | A list row that's pointed at | black at 3% on `paper` | white at 6% on `paper` |
| `card` | The shadow under cards and groups | 0 1px 2px, `#101828` at 4% | none |
| `nav-active` | The chosen page in the navigation, with a blue icon and a medium ink label | `#E2E2E4` | white at 10% |
| `frame` | The outline of the panel and of the sidebar's status | black at 10% | white at 8% |
| `badge` | Badges such as "Recommended", under ink text at 80% (8.8:1, 8.1:1) | `ink` at 9% | `ink` at 9% |
| `leaf` | The one accent: what's chosen, focus, progress | `#355EDD` | `#507CF7` |
| `leaf-solid` | Fills with white text, such as the main button | `#355EDD` | `#426CE5` |
| `brand` | The logo's green | `#0E5A46` | `#0E5A46` |
| `brand-ink` | Your voice in the microphone step, the welcome's caret, the Ready dot: 3:1 on paper | `#23A873` | `#86E3B4` |
| `brand-solid` | Today's bar, the setup's progress, the model download: 3:1 on the canvas too (7.0:1, 12.3:1) | `#0E5A46` | `#86E3B4` |
| `bar` | Chart bars other than today: 3:1 on paper (3.03:1, 3.8:1), clearly weaker than today's in both themes (8.2:1 and 11.0:1 for today; in dark, today is 2.9:1 brighter than them) | `#23A873` | `#27875F` |
| `link` | Text links and blue text | `#2D54D3` | `#96B6FE` |
| `ok` | It worked: from the logo's greens, 4.8:1 on canvas, 5.7:1 on paper (11.0:1 in dark) | `#17754F` | `#86E3B4` |
| `warn` | Something is missing: 4.8:1 on canvas, 5.6:1 on paper (8.9:1 in dark) | `#A84E07` | `#EEB154` |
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
| Logo with name: the mark and the drawn name "voocl" | The sidebar (the mark 22 px tall, its left edge on the column of the navigation's icons, 24 px above the first page) and the welcome. The name is drawn, not set in a font |

The drawn name is lowercase, "voocl", only in the logo. In running text, titles and buttons the name is written "Voocl".

While Voocl listens, the Windows tray icon turns red (`#D92D20`) and gains a red dot at the bottom right, clear of the shapes, so it changes in shape as well as color. The Linux tray shows the small app icon on a red tile with both shapes white. The macOS menu bar shows icons in one color, so there it becomes a `#1E1F24` tile with the small icon's shapes cut out.

`build/appicon.icon` (Icon Composer, for macOS 26) is still the default Wails icon.
