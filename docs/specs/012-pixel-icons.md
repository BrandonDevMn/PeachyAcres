# 012 Pixel-art icons

**Status:** Built (2026-12-18; old image folders deleted in the follow-up release)
**Last updated:** 2026-12-18

## Goal

Replace today's large, blurry icon images with real pixel art on a small grid: one list, one
folder, tiny files, crisp on every screen. The art can be re-imagined; it does not have to be the
user's original files (said by the user 2026-12-18).

## Background

- Today: 33 in-game icons (6 menus, 2 items, 4 farms, 21 characters) cut from large images by
  hand-tuned scripts into 216 to 432 px PNGs, about 80 to 140 KB each, about 4 MB in all. They are
  smooth images made to look pixelated, so they blur when scaled.
- Comparison (`docs/art/reference/012-icon-comparison.png`): automatic conversion gives 2 KB (32 grid)
  or 4 to 5 KB (48 grid) per icon. Simple subjects convert well; busy scenes go muddy, worst at 32.
- All 33 converted to 48 x 48: `docs/art/reference/012-all-icons-48.png`.
- Decided with the user: store as PNG, not SVG (pixel art as SVG is bigger and harder to edit).

## Rules

1. **Grid.** Every in-game icon, the farm pictures included, is pixel art on a **48 x 48** grid, saved as a PNG with at most 32
   colours and a transparent background where the icon is not a full tile.
2. **Crisp scaling.** The game shows icons with `image-rendering: pixelated`, so each art pixel
   becomes a sharp block. Display sizes stay as today (40 point top bar, 56 point rows, 72 point
   character grid, 96 point items, about 150 point farms).
3. **One list, one folder.** All icons live in `frontend/public/icons/<id>.png` with ids like
   `menu-crossroads`, `item-gold`, `farm-cottage`, `character-fox`. One list in code names every
   icon; screens ask for an icon by id instead of a file path.
4. **Where the art comes from.** For each icon, a hand-made 48 x 48 PNG in
   `frontend/art/pixel/<id>.png` wins. Without one, a script converts the current large art
   automatically (shrink to 48 x 48, reduce to 32 colours, no dithering). Source art stays in
   `frontend/art/`.
5. **Hand-made art guidance** (for the user's image tool): "48×48 pixel art icon, one subject, thick
   dark outline, limited palette, no anti-aliasing, transparent background".
6. **Needs redrawing:** `menu-crossroads` and `menu-peachyville`, which are busy scenes
   that convert poorly. They use the automatic version until new art arrives.
7. **Old files.** The old `characters/`, `farms/`, `items/` and `menus/` images stay in place for one
   release, so an installed app still running the old page keeps working (compatibility rule 3, in
   spirit), then a later release deletes them.
8. **Not included:** the Home Screen app icon and the install-page icon (spec 001) stay as they are.

## Acceptance criteria

- [x] AC-1: Every icon in the list has `frontend/public/icons/<id>.png`, 48 x 48, at most 32
      colours, under 10 KB; no icon file exists that is not in the list.
- [x] AC-2: Every place in the game that shows an icon gets it from the list by id.
- [x] AC-3: Icons are drawn with `image-rendering: pixelated`.
- [x] AC-4: A hand-made file in `frontend/art/pixel/` replaces the automatic one.
- [x] AC-5: The old image folders still exist in this release.
- [x] AC-6: The game looks the same as today apart from the sharper, pixel-art icons.

Built: 33 icons at about 1.3 KB each (was about 4 MB in all). List: `frontend/src/icons.ts`.
Script: `frontend/scripts/make-pixel-icons.py` (inputs `frontend/art/cut/<id>.png`, overrides
`frontend/art/pixel/<id>.png`). Tests: `frontend/tests/pixel-icons.test.ts`.

**Follow-up release (done 2026-12-18):** deleted `frontend/public/{characters,farms,items,menus}`
and the old cutting scripts (`make-character-icons.py`, `make-farm-icons.py`, `make-menu-icons.py`);
`art/cut` keeps their output. AC-5's test now checks the folders are gone. Icon paths and scripts
named in specs 003 to 010 are replaced by this spec.

## Open questions

1. ~~Farm grid~~ Answered 2026-12-18: 48 x 48 like everything else.
2. ~~Redraw list~~ The user left it to Claude ("whatever you think is best"): Crossroads and
   Peachyville only. They are busy scenes shown at 40 points in the top bar; everything else
   converts well enough. More can be added any time by dropping in hand-made art.
3. ~~Display sizes~~ Keep today's (Claude's call, as the comparison showed the uneven scaling is
   barely visible).

Changed 2026-12-18: spec 018 adds `stat-energy` and `stat-health` (35 icons).
Changed 2026-12-18: spec 019 adds `month-sprong`, `month-soomer`, `month-fumble`, `month-winturr` (39 icons).
Changed 2026-12-18: spec 020 adds `menu-fishing`, `menu-trout-pond`, `item-trout`, `game-d10` (43 icons) and the
first scenes (`/scenes/trout-pond-1.png`, `-2.png`, 128 x 120), preloaded and cached like icons.
Changed 2026-12-18: spec 021 removes `menu-trout-pond` and the Trout pond scene, and adds a menu icon and
two scene frames per seasonal pond, four fish and `game-d6` (51 icons, 8 scenes).
Changed 2026-12-18: spec 022 adds `menu-sleep` (bed) and `game-moon` (53 icons).
Changed 2026-12-18: spec 023 adds `person-gill`, the first of the people icons (54 icons).

Changed 2026-12-18: the dice icons are gone (no dice on screen); spec 025 adds the mining icons and four tunnel scenes, spec 026 `person-rocky` (64 icons, 16 scenes).
Changed 2026-12-18: the user's artist redrew the places (21) and characters (21), imported with
`import-art-sheet.py`, and the eight scenes, imported with `import-scene-panels.py`. Scenes are now
256 x 240 with up to 64 colours (painted scenes need the detail); both frames are the same picture
until a second frame is drawn.
Changed 2026-12-18 (second delivery): all icons are now the artist's, on an exact 4x pixel grid, plus
the eight `anim-` frames (72 icons). The painted scenes from the first delivery stay (user's choice
over the second delivery's 128 x 120 two-frame scenes).

Changed 2026-12-18: the user's farming sheet adds 7 items, 8 `field-` pictures and `person-petunia` (88 icons).
