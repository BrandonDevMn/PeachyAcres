# 035 UX fixes from the first recording

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

Fixes the user chose after watching specs 031 to 034 on the iPhone (screen recording of
2026-12-18, 19:23). Each changes how something shows, not a game rule.

## Rules

1. **Toasts drop in at the top** of the content, just under the HUD, instead of rising at the
   bottom where they covered "Cast your line", shop lines and "Today on the farm" (changes spec
   032 rule 11). They drop down 12 points as they appear; Reduce Motion only fades.
2. **Watering with no energy** greys out "Water all" and the sheet's "Water (1 energy)" when
   energy is below 1, with "Out of energy. Sleep to fill it up." under them (like spec 032 rule
   5 for fishing and mining). The server still decides.
3. **No flash on return.** The farm's field and each shop's rows are remembered for the session.
   Opening them again shows the remembered ones at once while the fresh answer loads; their
   action buttons wait for the fresh answer. "Delete everything" forgets them.
4. **One date style.** The Sleep pop-up says "it becomes Sprong · Day 2 · Year 1." (changes
   spec 022's wording).
5. **One title on the welcome.** The welcome screen (signed out) has no small "Peachy Acres"
   in its top bar, because the wordmark is right under it. Setup screens keep it.
6. **The latest find stays** while the next cast or swing plays, dimmed to half, until the new
   result replaces it (changes spec 032 rule 2).
7. **The strip under the tab bar is terracotta**, like the strip at the top (the user, mid-way
   through these fixes). In the installed app the page behind the game is `--color-peach-600`
   (changes spec 031 rule 4's cream; spec 001 AC-17's strip is peach again).

## Acceptance criteria

- [x] AC-1: Toasts are at the top of the content, under the HUD, on every page.
- [x] AC-2: With energy 0, Water all and the sheet's Water are disabled with the line.
- [x] AC-3: A second visit to the farm or a shop shows the remembered rows at once with buttons
      disabled, then the fresh ones; Delete everything forgets them.
- [x] AC-4: The Sleep pop-up uses "Sprong · Day 2 · Year 1".
- [x] AC-5: The signed-out welcome has no small top-bar title; setup screens do.
- [x] AC-6: The last find stays, dimmed, during the next go.
- [x] AC-7: In the installed app the page behind the game is terracotta.

## Notes from building

- Rule 5: only the signed-out welcome drops the small title (it's the only screen with the big
  wordmark); setup screens keep it as their only title.
- Tests: `frontend/tests/ux-recording-fixes.test.tsx`, plus the older title, date and strip
  tests updated.
