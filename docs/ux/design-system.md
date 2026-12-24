# Design system

Rule prefix: `DS` · Code: `frontend/src/index.css` (tokens, motion), `src/components/` (Sheet,
ConfirmDialog, Toasts, MenuItemRow, QuantityPicker, NameField, LoadingScreen,
Wordmark), `src/icons.ts`, `src/pwa/preload.ts` · Art: [art.md](art.md)

A cozy native-iPhone feel: Stardew Valley and Animal Crossing warmth with Apple-like clarity.
Light theme only, the system font, pixel-art pictures, iOS motion. Every screen builds from the
pieces below; screen docs name them instead of restyling them.

## Colour and type

- **DS-1** The palette is the Tailwind theme in `index.css`, and nothing else is used for colour:

  | Token | Colour | For |
  | ----- | ------ | --- |
  | `cream` | #FFF6E9 vanilla | page background |
  | `card` | #FFFDF8 | cards, sheets, the footer |
  | `peach-100` | #F8D4B8 soft peach | secondary surfaces, selected pills, placeholders |
  | `peach-600` | #B64D32 terracotta | primary actions, selection, the strips at the top and bottom |
  | `peach-500` | #9E3F27 | terracotta pressed |
  | `bark` | #493127 espresso | text |
  | `orchard` | #527A43 | success, "Seasonal find!" |
  | `energy` | #3F7FB5 | energy |
  | `gold` | #8A6212 | Peachies |

  *Why the odd names:* the old token names were kept with new values so every screen changed at
  once.
- **DS-2** Text on every background meets WCAG AA: 4.5:1 for body text, 3:1 for large text and
  controls (a test checks the token pairs).
- **DS-3** Text is the system font; headings use the rounded system font (`--font-rounded`). No
  pixel fonts for text. Text size is fixed: it doesn't follow the iPhone's Text Size setting (the
  user's choice).

## Pictures

- **DS-4** Every in-game picture is pixel art on a 48 × 48 grid (scenes 256 × 240), at most 32
  colours, shown with `image-rendering: pixelated` so each art pixel is a sharp block. Screens ask
  for an icon by id from `src/icons.ts`; files are `public/icons/<id>.png`. Ids are kinds:
  `menu-`, `item-`, `farm-`, `character-`, `anim-`, and so on. Scenes may use up to 64 colours.
  *Why PNG, not SVG:* smaller and easier to edit for pixel art.
- **DS-5** Every picture keeps a fixed size and a soft peach placeholder while it loads, so
  nothing jumps (small glyphs in bars, menus and the wordmark have no placeholder, nor does the farm on wide screens, SHELL-24).
- **DS-6** Icons, scenes and location banners load in the background when the game starts and the
  service worker serves them from the phone afterwards (FE-20).

## Motion (all of it gives way to Reduce Motion, DS-12)

- **DS-7** Going deeper slides the new screen in from the right while the old one moves a little
  left; going back does the reverse: 0.35 s, iOS easing (`cubic-bezier(0.32, 0.72, 0, 1)`). The
  top bar stays put. Setup steps fade and slide in gently.
- **DS-8** Pressed buttons and links dim and shrink very slightly, like iOS.
- **DS-9** Action animations are 4 frames of 48 × 48 art (`anim-<action>-1` to `-4`), 250 ms
  each, shown in the action button (ACT-1), never inside a location banner. Animations never decide or delay anything: the server's answer shows as soon as the
  animation's fixed time is over.

## Pieces

- **DS-10** **Pop-ups** (`Sheet`, `ConfirmDialog`) appear as centered rounded cards over a
  fading backdrop and scale/fade away when closed. Tapping outside, Escape or the cancel button closes
  them and nothing happens. A dangerous action's button is red and says what it does ("Delete
  everything"), next to a safe one ("Keep playing"). They're drawn at the end of the document.
  *Why:* inside a page, its slide-in animation pins them to the page instead of the screen.
- **DS-21** **A pop-up never leaves the screen**: it's at most as tall as the space between the clock and the home bar, and
  what's in it scrolls. A long list (`sheetList` in `Sheet.tsx`) scrolls by itself, so the title and the way out stay in view.
- **DS-11** **Toasts** (`Toasts`): one at a time, dropping in 12 points just under
  the status bar, an item icon and a short line ("+1 Strawberry", "Watered 3 plants"), or several pictures
  with how many of each (ACT-4), or a shopkeeper's face and what they say (BAG-10, for `TOAST_SAYS_MS`),
  for `TOAST_MS`, then fading. They show over a pop-up and its dimmed page. VoiceOver reads each once (a polite live region).
- **DS-13** **Rows** (`MenuItemRow`): a 40-point picture, a name on one line (truncated), an
  optional subtitle and badge, and "›" when it goes deeper. Each row is a button at least 44
  points tall.
- **DS-14** **When the player can't act**, the button greys out with one line under it saying why
  and what to do ("You need a pickaxe. Rocky Rhodes gives your first one free."), often with a button
  that goes there. Too little energy is DS-20 instead. The server still decides; a refusal shows its message.
- **DS-20** **Out of energy** (`OutOfEnergy.tsx`): a button that costs more energy than the player has still works. Tapping
  it sends nothing and opens a pop-up: what it takes and what the player has, each food in the Bag that gives energy (INV-9) with
  what it gives and Eat (or Drink, COOK-7), "Go to sleep", which opens the Sleep page, and "Not now". With no such food it
  offers only sleep. It stays up after a bite until there's enough. A server's `too_tired` opens it too. Anything else in
  the way (nothing to do, no tool, missing materials) comes first and greys the button out as in DS-14.
  *How:* buttons use `withEnergy` (`src/energy.ts`), which fires an event the app listens for, so every page shares one pop-up.
- **DS-15** **No flash on return:** screens the player comes back to show what they last knew at
  once (`src/known.ts`) while the fresh answer loads; their action buttons wait for the fresh
  answer. After a farm-wide action the page updates in place, without reloading its sections.
- **DS-16** **Loading:** after a tap that moves on ("Start farming", "Sign in"), the button shows
  it's working and the current screen stays until the next is ready. Only a cold start shows the
  loading screen: full-screen terracotta, the app icon, "Peachy Acres", a small spinner and
  "Checking the farm gate...", matching iOS's launch picture. It waits for the icons too, at most
  `ICON_WAIT_MS` longer.

## Accessibility

- **DS-12** With Reduce Motion on, the phone's or the game's switch (MISC-29), slides, drops, pulses and frames become short fades or
  nothing; nothing depends on motion. Code asks `calm()` (`src/motion.ts`), never the phone directly.
- **DS-17** Every button, link and field shows a 3-point terracotta outline when reached by
  keyboard or switch control (`:focus-visible`), not when tapped.
- **DS-18** States are never told by colour alone: badges, icons or words carry them too.
- **DS-19** Every picture that means something has a label for VoiceOver; decoration has empty
  alt text.

## Ideas / not now

- Swipe from the edge to go back (2026-12-18).
- Following the iPhone's Text Size setting; allowing pinch zoom (the handoff's wish, left for a
  separate decision).
- Vibration: iOS web apps can't. Sounds are in [misc.md](misc.md) (MISC-12).
