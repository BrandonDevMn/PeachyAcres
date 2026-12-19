# 031 UX modernization (phase 1 of 4)

**Status:** Built (phase 1, 2026-12-19). **Changed by [052](052-ui-rewrite.md):** rules 2 (HUD), 4
(tab bar), 5 (back buttons), 7 (Crossroads tiles, wordmark, Today) and 8 (tab crossfade) are replaced.
**Last updated:** 2026-12-18

## Goal

The user brought a UX/UI handoff ("Peachy Acres UX-UI Handoff", kept in `docs/ux-handoff/`):
make the menu game feel like a native iPhone game, cozy like Stardew Valley and Animal Crossing,
with Apple-like clarity. Same mechanics, same art, same server rules. It asks for a plan first,
then phase 1, with later phases reviewed separately. This spec is the plan and phase 1 in detail.
Phases 2 to 4 each get their own spec when we get there.

## What the handoff decides (the user's)

- **Palette:** vanilla `#FFF6E9` background, cream `#FFFDF8` cards, soft peach `#F8D4B8`
  secondary surfaces, terracotta `#B64D32` primary actions, espresso `#493127` text, orchard
  green `#527A43` success, blue energy, gold currency. System font, rounded headings, a 4 px
  spacing scale, soft shadows, rounded surfaces, no pixel fonts for text.
- **A compact HUD:** location, season, day and year, energy and health with numbers, Gold.
- **Four tabs:** Explore (Crossroads, town, fishing, mining), Farm, Bag, You (profile,
  settings). Clear selected state, contextual back buttons, scroll and history kept.
- **Crossroads as a daily home:** two-column illustrated tiles (Your farm, Peachyville, Go
  fishing, Go mining) with real-state subtitles, and a short "Today on the farm" panel.
- Later phases: farming sheets and states (2), fishing and mining scene and feedback (2),
  merchants, bag and profile (3), onboarding, sleep and seasons, accessibility and PWA polish (4).
- No new mechanics, no invented numbers, no new framework, no migrations for visual changes.

## Audit (today's app)

- One `App.tsx` state machine with 15 menu pages (`crossroads`, `player`, `farm`,
  `peachyville`, `fishing`, `pond`, `mining`, `tunnel`, `gill`, `rocky`, `petunia`,
  `inventory`, `profile`, `settings`, `info`), navigated by `go()` with iOS-style slides
  (spec 014) and a "back row" as each page's first item (spec 006).
- Shell: `AppShell.tsx` (peach top bar: player icon, date, title, menu icon, energy and health
  row). No bottom bar since v0.04.
- Shared pieces: `MenuItemRow`/`BackRow`, `Sheet`, `ConfirmDialog`, `InfoDialog`, `StatsRow`,
  `ActivityScreen` (fishing and mining), `MerchantScreen` (all three merchants), `FieldScreen`,
  `InventoryGrid`, `SleepNight`, loading, offline, slow-down and reload screens.
- Colours are four Tailwind theme tokens in `index.css` (cream, peach-100/500/600, bark).
- Gold isn't in the top bar today; it lives in the inventory.

## Phase 1 rules

1. **Tokens.** The handoff's palette as Tailwind theme tokens, replacing today's four. Text on
   every background checked at WCAG AA (4.5:1 for body text, 3:1 for large text and controls).
   Headings: the system rounded font (`ui-rounded`) where available.
2. **HUD** (replaces today's peach top bar on Explore, Farm, Bag and You):
   - Row 1: the location's name (large, rounded, espresso), and Gold with the coin icon at the
     right.
   - Row 2: the month icon and "Sprong · Day 1 · Year 1".
   - Row 3: energy and health bars with their icons and numbers (today's spec 018 row, restyled).
   - Light vanilla background with the iPhone safe area kept; no peach band at the top.
   - The menu-info pop-ups (spec 006) stay, behind a small ⓘ button next to the name.
3. **Gold in the HUD** comes from the backpack (`GET /api/v1/me/inventory`, already there), read
   when the game starts and after anything that changes Gold. No server change.
4. **Tab bar** at the bottom: Explore, Farm, Bag, You, each with an existing pixel icon
   (Crossroads, the player's farm picture, the backpack, the player's portrait) and a label. The
   selected tab has a terracotta label and a soft peach pill behind the icon, and is announced as
   selected. Each tab remembers where it was (its own page stack) and its scroll position.
   Tapping the selected tab again goes back to its first page. Buttons at least 44 x 44.
   - It sits above the iPhone's bottom safe area. The issue-001 strip under the installed app
     takes the tab bar's cream colour instead of peach, so the bar runs to the bottom edge
     (changed while building: a peach band under a cream bar looks like a gap).
   - Explore: Crossroads, Peachyville and its merchants, Go fishing and the pond, Go mining and
     the tunnel. Farm: the farm page (sleep and field). Bag: the inventory. You: your page,
     profile, settings, info.
   - The tab bar hides on the fishing and mining scenes (the handoff allows it); the back button
     stays obvious.
5. **Back buttons** move from "back rows" in the content (spec 006) into the HUD: a "‹ {parent}"
   button at the top left on every page below a tab's first page.
6. **Your page and the hint.** The You tab replaces the top-left player icon and spec 015's "Tap
   to see your page" hint, which go away. Share (spec 016) stays on the You page.
7. **Crossroads:**
   - A wordmark: "Peachy Acres" in the rounded heading font with a thin terracotta line swooping
     under it around the existing peach app icon (CSS lines; the peach is the existing icon, no
     new art).
   - "Good morning, farmer!" and "What would you like to do today?"
   - A 2 x 2 grid of tiles, each the existing icon on a tinted card with a name and a subtitle
     from real state:
     - **Your farm** (the farm's own picture): "{n} crops ready" if any are ripe, else "{n} need
       water" if any growing crop isn't watered today, else "All quiet" (or "Frozen for Winturr").
     - **Peachyville**: "Visit the shops".
     - **Go fishing**: this season's pond name.
     - **Go mining**: this season's tunnel name.
   - **Today on the farm:** up to three short lines from real state, each a link: "Harvest {n}
     ripe crops", "Water {n} crops", "Plant {crop} (you have {n} seeds)", or in Winturr "The
     ground is frozen. Try fishing or mining." Nothing invented.
   - The farm's state comes from `GET /api/v1/me/field` (already there; no server change).
8. **Motion:** tab switches crossfade (150 ms); pages within a tab keep spec 014's slides. Reduce
   Motion as before.
9. **Everything else stays** until its phase: the farm page, activity screens, merchants, bag and
   onboarding keep their current layouts inside the new shell and tokens.

## Frontend-only vs server-dependent

Phase 1 is frontend-only: no new endpoints, no migrations. Later phases, flagged now:

- An end-of-day summary (phase 4) needs per-day totals the server doesn't keep: a separate spec.
- Item descriptions and categories in the Bag (phase 3) need item data (shared list, no
  migration).
- Anything like a collection book (handoff's "future ideas") is a new feature: its own spec.

## Risks

- **Bottom bar on the installed iPhone app** (issue 001): checked on the device with a recording.
- **Many earlier specs change:** 005 (menu bar), 006 (back rows, player icon), 015 (hint),
  017 and 007 (rows become tiles). Each gets a "Changed" note. Their tests that pin the old
  layout are updated to the new one, never deleted without a replacement.
- **Navigation state:** stacks per tab must keep the spec 014 slides and the sleep and offline
  flows working.

## Acceptance criteria (phase 1)

- [x] AC-1: The palette tokens are in use; contrast checked by a test over the token pairs.
- [x] AC-2: The HUD shows the location, date, energy and health with numbers, and Gold; the info
      pop-up is behind ⓘ.
- [x] AC-3: The tab bar has four tabs with icons and labels, a clear and announced selected
      state, 44 x 44 targets; each tab keeps its own page and scroll; tapping the selected tab
      returns to its first page.
- [x] AC-4: Back buttons in the HUD go to the parent page; history works within each tab.
- [x] AC-5: The Crossroads shows the wordmark, greeting, four tiles with real-state subtitles, and
      the Today panel from real state (tested for ripe, unwatered, seeds, Winturr).
- [x] AC-6: The tab bar hides on the fishing and mining scenes; back still works.
- [x] AC-7: Layout holds at 320, 375, 390 and 430 points wide (screenshots), with safe areas.
- [x] AC-8: Reduce Motion, VoiceOver labels and visible focus checked; coverage thresholds hold.

## Notes from building

- The user approved phase 1 and said to push live as usual (2026-12-19).
- The iPhone's status bar text is white in the installed app, so the top safe area is a thin
  terracotta strip above the light HUD. The manifest and launch colours are unchanged.
- Peachyville's subtitle is "Visit the shops" (the people's names cut off on narrow phones).
- Small glyphs in the HUD, the tab bar and the wordmark have no peach placeholder behind them
  (spec 014 rule 1 still holds for menu, row and tile pictures).
- Tests: `frontend/tests/ux-modernization.test.tsx`; earlier specs' tests were updated to the
  new layout. AC-7 was checked with screenshots at 320, 375, 390 and 430 points.

## Open questions

None for phase 1. Phase 2 (farming sheets, fishing and mining feedback) needs its own spec.
