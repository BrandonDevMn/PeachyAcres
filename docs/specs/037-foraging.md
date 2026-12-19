# 037 Foraging: The Woods

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 052 and 053** (2026-12-19): spec 052: The Woods opens the season's woodland directly; spec 053: a forage finds something on 49% + the Foraging level and gives 1 Foraging XP.

## Goal

A third activity like mining (spec 025): each season has its own woodland. Foraging finds Oak
Wood, or the woodland's own discovery. It works in every season, Winter included, when the farm
is frozen. From the user's foraging handoff (`docs/ux-handoff/foraging/`).

## Decided with the user (2026-12-18)

- Destination **The Woods**, reached from the Crossroads. Tool: **Axe**. Common find: **Oak
  Wood**. Action: **Forage**.

  | Season (month id) | Woodland | Discovery |
  | ----------------- | -------- | --------- |
  | Spring (`sprong`) | Blossomwood Grove | Fairy Truffle |
  | Summer (`soomer`) | Sizzleleaf Forest | Golden Honeycomb |
  | Fall (`fumble`) | Tumbletwig Woods | Royal Acorn |
  | Winter (`winturr`) | Shiverpine Forest | Frostcap Mushroom |

- **Copy mining exactly:** a forage costs **10 energy** and needs an **Axe**. A d100; **51 or
  more finds something**, then **a d10: 1 to 9 is Oak Wood, 10 is the woodland's discovery** (1
  in 20 forages). 1 to 50 finds nothing. One item per find (like mining: the discovery replaces
  the wood, never both).
- **The Axe** is a free starter from Timber McStump (spec 038) for anyone who has none, like the
  watering can. New characters don't start with one; nobody gets one automatically.
- **Crossroads layout:** "Your farm" becomes a wide tile on top, then Peachyville and Go fishing,
  then Go mining and The Woods.

## Rules

Like mining (spec 025 and the play-screen rules of spec 032), with:

1. **Crossroads:** "Your farm" spans both columns on top; then 2 x 2: Peachyville, Go fishing,
   Go mining, **The Woods** (its icon: an axe in an oak stump; subtitle: this season's woodland).
2. **The Woods** lists only the woodland of the player's current month, with its icon and a line
   (drafts): Blossomwood "Blossoms, moss and magic mushrooms"; Sizzleleaf "Oak shade, bees and
   sunbeams"; Tumbletwig "Orange leaves and acorns"; Shiverpine "Snowy pines and blue
   mushrooms". Under it: "A new woodland opens each season." Pop-up: "Each season has its own
   woodland, with oak wood and one find you can only make there. Each forage costs 10 energy,
   and you need an axe."
3. **Woodland screen:** spec 032's activity screen: its two-frame scene, the chopping animation
   (4 frames, spec 028 timing) on the scene, the latest find ("Seasonal find!" for the
   discovery), "Tool: Axe", "In your bag: {n} wood and finds", a "Forage" button with "Costs 10
   energy" and "{n} forages left today". Pop-up: the woodland's description (drafts below) plus
   "Forage for 10 energy. Roll 51 or higher to find something: usually oak wood, sometimes a
   {discovery}."
   - Blossomwood Grove: A blossoming woodland of pink petals, wildflowers, soft moss and
     magical mushrooms.
   - Sizzleleaf Forest: A dense oak forest buzzing with bees under warm golden sunlight.
   - Tumbletwig Woods: A golden woodland of orange leaves, fallen acorns and crunchy paths.
   - Shiverpine Forest: A snowy pine forest with frozen branches and glowing blue mushrooms.
4. **Can't forage:** no Axe: "You need an axe. Timber McStump gives your first one free." and a
   "Visit Timber" button; out of energy: as fishing and mining.
5. **A forage** (server): checks a character, a known woodland, this season's woodland (409
   `out_of_season`, "This woodland is closed until {month}."), an Axe (409 `no_axe`, "You need
   an axe."), at least 10 energy (409 `too_tired`, "Too tired to forage. You need 10
   energy."). Then takes 10 energy, rolls, and adds the find, saved together (the shared
   energy-action batch), never below 0 energy.
6. **On screen:** "You found Oak Wood!" or "You found a Fairy Truffle!" with the picture, or on 1
   to 50 "Just leaves. Try again." A "+1 Oak Wood" toast (spec 032).
7. **New items**, after the crops: Axe, Oak Wood, Fairy Truffle, Golden Honeycomb, Royal Acorn,
   Frostcap Mushroom (ids `axe`, `oak-wood`, `fairy-truffle`, `golden-honeycomb`,
   `royal-acorn`, `frostcap-mushroom`). The Axe is never used up.
8. **The Bag:** a new "Wood and finds" category; facts "From Timber McStump" (Axe), "Found in
   every season's woodland" (Oak Wood), "Found in Blossomwood Grove in Spring" and so on; Timber
   buys them (spec 038).
9. **The morning** of a new season (spec 034) also names the open woodland: "Open now:
   Sizzlewater Pond, Sizzlepeak Tunnel and Sizzleleaf Forest".
10. Foraging doesn't move time. Rate limits, Reduce Motion and player isolation (spec 024) as
    mining.

## Data

No migration: items live in the existing `inventory` table by id.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/v1/me/foraging/forages` | `{ "woodlandId": "blossomwood-grove" }` | 200 `{ "roll", "d10", "find": InventoryItem \| null, "stats" }` | 400, 404, 409 `out_of_season` / `no_axe` / `too_tired`, 429 |

`no_axe` joins spec 011's codes.

## Art (delivered by the user 2026-12-18)

Icons `menu-foraging`, `menu-blossomwood-grove`, `menu-sizzleleaf-forest`,
`menu-tumbletwig-woods`, `menu-shiverpine-forest`, `item-axe`, `item-oak-wood`,
`item-fairy-truffle`, `item-golden-honeycomb`, `item-royal-acorn`, `item-frostcap-mushroom`,
`person-timber`; frames `anim-chop-1` to `anim-chop-4`; scenes `{woodland}-1` and `-2`.

## Acceptance criteria

- [x] AC-1: Each month maps to exactly its woodland and discovery (pure logic).
- [x] AC-2: d100 51+ finds; d10 1 to 9 Oak Wood, 10 the discovery; 1 to 50 nothing; boundary
      rolls tested (pure logic).
- [x] AC-3: A forage takes 10 energy and adds the find together; Winter works.
- [x] AC-4: Out of season, no axe, too tired, unknown woodland and bad input change nothing.
- [x] AC-5: The route has a player-isolation case.
- [x] AC-6: Crossroads layout with The Woods; The Woods lists this season's woodland.
- [x] AC-7: The woodland screen works like the tunnel (find card, carry lines, help buttons).
- [x] AC-8: The new items are in the Bag with their category and facts; icons are listed.
- [x] AC-9: The new-season morning names the woodland.
- [x] AC-10: Existing fishing, mining, farming, sleep and shops still pass their tests.

## Open questions

None. The user kept the drafted words (2026-12-18).

## Notes from building

- Built 2026-12-18 with the user's art: `frontend/scripts/import-panel-art.py` cut the three
  pictures (icons and chop frames by white gutters, scenes by dark ones). The chop frames are
  trimmed to one shared box so the farmer fills the frame and stays put; the magenta key spreads
  into soft edges only where they touch the background (the Fairy Truffle is purple).
- No migration. Tests: `backend/tests/game/foraging.test.ts`, `backend/tests/routes/foraging.test.ts`,
  `frontend/tests/foraging.test.tsx`, plus isolation cases and updated lists.
