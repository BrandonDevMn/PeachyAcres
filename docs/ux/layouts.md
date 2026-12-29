# Layouts

Rule prefix: `LAYOUT` · Code: `frontend/src/frame.ts` (sizes, the choice), `src/components/Frame.tsx` (draws it),
`LayoutSetting.tsx`, `AppShell.tsx` (the horizontal page) · The farm around it: [app-shell.md](app-shell.md) SHELL-23

The game has two layouts, vertical and horizontal. They're layouts, not devices: each works on every screen, even where it looks
small. **Design and check pages in the vertical one only.** The horizontal one is made by the frame out of the same page, so a new page
needs nothing for it. *Why:* the user's goals (2026-12-28): vertical comes first, horizontal is nice to have, and neither should take thought again.

## Rules

- **LAYOUT-1** Each layout is one size, in points: vertical 440 by 782, horizontal 640 by 400 (`VERTICAL`, `HORIZONTAL`). The whole game grows or
  shrinks to fit the screen, never cut off, in the middle, clear of the clock, the island and the home indicator. The season's farm fills the rest (SHELL-23).
  *Why it grows:* one layout to design, not one for each screen (the user's choice). The sizes are Claude's picks.
- **LAYOUT-2** On Auto, a screen taller than wide gets the vertical layout and a wider one the horizontal. On an upright phone (under 600
  points wide and at least 560 high) the vertical layout has no frame: it fills the screen, at its real size, edge to edge.
- **LAYOUT-3** Settings has "Layout" with three choices: Auto ("Follows your screen: turn it and the game turns too."), Vertical ("Always tall, made
  for a phone held upright.") and Horizontal ("Always wide, made for iPads and computers."). It's Auto until changed, works at once, and is kept on the
  phone for every farmer on it. A forced layout stays, whatever the screen.
- **LAYOUT-4** Turning the screen, or changing the size of a window, changes the layout and nothing else: the same page, pop-up or game goes on as it was.
  *How:* `Frame` always draws the same elements and only changes their style. Moving what's inside, or a portal's target, would start it all over.
- **LAYOUT-5** The horizontal layout has a scene on the left, 256 points wide: the page's picture filling it, whoever stands in it (AVATAR-23,
  AVATAR-24), the stats on top and The Crossroads' button below. On the right is the page as it is in the vertical layout, without its banner and the bar;
  The Crossroads slides up over it. A page with no scene of its own shows its tile's picture. Before there's a farmer it's only the page, 440 points wide. A picture shows only a part of itself: its middle, or
  where `BANNER_FOCUS` (`icons.ts`) says. That number is optional. A fight's history and Hay There's sky are smaller there (`.beside`), so they're played without scrolling.
- **LAYOUT-6** What fills the screen (full-screen games, the Life Counter's tables, the aquarium's and the bonfire's full screen) is always the
  vertical layout, with the farm around it, and its pop-ups are drawn in it. Only a game that asks for the whole screen isn't (LAYOUT-10). On an upright phone it fills the screen, whatever the setting.
- **LAYOUT-10** A game can ask for the whole screen (`FullScreen` with `whole`). It's then drawn edge to edge at the screen's own shape, whatever Settings says, with no farm around it. What's tapped or read stays clear of the
  island and the home indicator. Turning the screen reshapes it, and the game goes on.
- **LAYOUT-7** A finger's way is measured in the game's own points: a dragged card stays under the finger, and a golf shot's drag is as long on every screen.
- **LAYOUT-8** Every place on The Crossroads opens in the horizontal layout. *Why a test for it:* so nobody has to look.
- **LAYOUT-9** (device) An iPhone or iPad turned with the game open changes layout by itself, in the installed app too, with nothing under the
  island; text is sharp on an iPad.

## For whoever writes a page

- Never size anything by the screen. Inside the frame `fixed inset-0` is the frame, since it's transformed. For the insets write
  `var(--safe-top,env(safe-area-inset-top))` (and `--safe-bottom`); for a part of the height `calc(55*var(--vh,1vh))`; for the strip's width `max-w-[var(--strip,440px)]`.
- Draw what goes over the page with `createPortal(…, useHost())`, never `document.body`. `useHost(true)` with `InHost` is for what fills the screen; `Sheet` and `FullScreen` do it already.
- Divide what `clientX` and `getBoundingClientRect` say by `scaleOf(element)` before moving something by it, and multiply a canvas's sharpness by it.
- Tests are on an upright iPhone (`tests/setup.ts`); set `window.innerWidth` and `innerHeight` to turn it.

## Ideas / not now

- The Crossroads always open on the left, or one wide page with more columns: shown to the user and not chosen (2026-12-28); each costs height or a second design of every page.
- Taller pictures for the scene: not needed (`BANNER_FOCUS`).
- Full-screen games laid out sideways.
