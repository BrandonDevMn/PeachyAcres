# 028 Action animations

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

## Goal

The fishing cast and the pickaxe swing (specs 020 and 025, "no dice on screen") currently rotate
the item icons. The user wants the animations to look different from the icons: real little
animations of the action.

## Decided with the user (2026-12-18)

- The fishing and mining animations should be different pictures from the icons.
- The user will have another AI draw art, from a brief and sprite sheets Claude provides
  (`docs/art/brief.md`, `docs/art/sheets/`), for **all** the game's pictures plus these
  animation frames.

## Rules

1. **Frames.** Each animation is 4 frames, 48 x 48 pixel art, new icon kind `anim-`:
   `anim-cast-1` to `-4` (a rod raised, swinging forward, the line flying, the bobber landing)
   and `anim-swing-1` to `-4` (a pickaxe raised, coming down, hitting a rock with sparks, chips
   flying). The brief describes them.
2. **Playing.** When the player presses Fish or Mine, the frames play in order, 250 ms each
   (1 second in all, the same as today), shown at 96 points, then the result shows. No rotating
   of the item icon any more.
3. **The frames are the user's artist's** (`docs/art/sheets/4-animations`): a little farmer casting
   a rod into water, and swinging a pickaxe at a rock. Imported with `import-art-sheet.py`.
4. **Reduce Motion:** no frames play; the result fades in after the short pause (as today).
5. Frames are preloaded and cached like every icon (spec 014).

## Acceptance criteria

- [x] AC-1: Fishing plays `anim-cast-1` to `-4`, mining `anim-swing-1` to `-4`, 250 ms each,
      then the result; the item icons are not used for the animation.
- [x] AC-2: With Reduce Motion, no frames play.
- [x] AC-3: The eight frames are 48 x 48 pixel icons listed in `icons.ts` and preloaded.
- [x] AC-4: `import-art-sheet.py` brings a finished sheet back into the game (tested with a
      round trip of today's art).

Tests: `frontend/tests/action-animations.test.tsx` (and the fishing and mining screen tests).
Code: `frames` in `frontend/src/activities.ts`, the frame timer in
`frontend/src/components/ActivityScreen.tsx`. AC-4: the importer was checked by a round trip of
the old art, and then used for both of the artist's deliveries.

## Open questions

None.
