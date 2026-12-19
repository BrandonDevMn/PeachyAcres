# 025 Go mining

**Status:** Built (2026-12-18; on-device check pending; d10 change approved and built 2026-12-18)
**Last updated:** 2026-12-18

> **Changed by 052 and 053** (2026-12-19): spec 052: Go mining opens the season's tunnel directly; spec 053: a swing finds something on 49% + the Mining level and gives 1 Mining XP.

## Goal

A second activity like fishing (specs 020 and 021): each season has its own mining tunnel. A swing
can find Stone, or the tunnel's own jewel.

## Decided with the user (2026-12-18)

- A mining activity like fishing. Each season has its own tunnel, each with Stone and one jewel:

  | Season (month) | Tunnel | Jewel |
  | -------------- | ------ | ----- |
  | Sprong | Sproutstone Tunnel | Bloomstone |
  | Soomer | Sizzlepeak Tunnel | Sunburst Ruby |
  | Fumble | Crumblebrook Tunnel | Amberleaf |
  | Winturr | Shiverrock Tunnel | Frost Sapphire |

  Descriptions (the user's):
  - Sproutstone Tunnel: An overgrown cavern filled with tangled roots, flowering vines, and
    sparkling pink crystals.
  - Sizzlepeak Tunnel: A suspiciously warm tunnel with glowing orange rocks, steaming cracks, and
    shimmering red jewels.
  - Crumblebrook Tunnel: A rustic cavern covered in fallen leaves, golden minerals, and oversized
    mushrooms.
  - Shiverrock Tunnel: A freezing cavern filled with icicles, frozen pools, and brilliant blue
    crystals.
- **A swing costs 10 energy and needs a Pickaxe.** New characters start with a Pickaxe;
  existing characters don't get one.
- **Dice:** a d100; **51 or more finds something**, then **a d10: 1 to 9 is Stone, 10 is the
  tunnel's jewel**. 1 to 50 finds nothing. *(Changed 2026-12-18 by the user: it was a d6 with 6
  for the jewel, 1 in 12 swings; now 1 in 20.)*

## Rules

Like fishing (spec 020 rules 4 to 9 and spec 021), with these differences:

1. **Crossroads:** a fourth row after Go fishing: "Go mining", "Tunnels to swing a pick in", the
   Go mining icon (a pickaxe in rock).
2. **Go mining** lists only the tunnel of the player's current month, with its icon and a short
   line (Sproutstone "Roots, vines and pink crystals"; Sizzlepeak "Warm rocks and steaming
   cracks"; Crumblebrook "Fallen leaves and giant mushrooms"; Shiverrock "Icicles and frozen
   pools"). Under it: "A new tunnel opens each season." Pop-up: "Each season has its own tunnel,
   with stone and one jewel you can only find there. Each swing costs 10 energy, and you need a
   pickaxe."
3. **Tunnel screen:** its name, icon and a two-frame scene drawn from its description; the pop-up
   is the user's description plus "Swing for 10 energy. Roll 51 or higher to find something:
   usually stone, sometimes a {jewel}." Button "Mine" with "10 energy".
4. **A swing** (server): checks a character, a known tunnel, this season's tunnel (409
   `out_of_season`, "This tunnel is closed until {month}."), a Pickaxe (409 `no_pickaxe`, "You
   need a pickaxe."), at least 10 energy (409 `too_tired`, "Too tired to mine. You need 10
   energy."). Then takes 10 energy, rolls the d100 and on 51 or more the d10, and adds 1 Stone
   (d10 1 to 9) or 1 of the jewel (10). Saved together, never below 0 energy.
5. **On screen:** a pickaxe swings once (about 1 second), then "You found Stone!" or "You found
   a Bloomstone!" with the picture, or on 1 to 50 "Just dust. Try again." No dice and no roll
   numbers on screen (user, 2026-12-18: the dice made players dizzy); the server still sends
   them.
6. **New items**, after the seasonal fish: Pickaxe, Stone, Bloomstone, Sunburst Ruby, Amberleaf,
   Frost Sapphire (ids `pickaxe`, `stone`, `bloomstone`, `sunburst-ruby`, `amberleaf`,
   `frost-sapphire`). New characters start with 10 Gold, a Fishing pole and a Pickaxe (spec 008
   change). The Pickaxe is never used up.
7. Mining doesn't move time. Rate limits and Reduce Motion as fishing.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | `/api/v1/me/mining/swings` | `{ "tunnelId": "sproutstone-tunnel" }` | 200 `{ "roll", "d10", "d6", "find": InventoryItem \| null, "stats" }` (`d10`: on a find, the d10; `d6`: always null since the d10 change, kept for old pages, spec 011) | 400, 404, 409 `out_of_season` / `no_pickaxe` / `too_tired`, 429 |

`no_pickaxe` joins spec 011's codes.

## Acceptance criteria

- [x] AC-1: Go mining after Go fishing; lists only this season's tunnel; the pop-ups.
- [x] AC-2: Each month maps to its tunnel and jewel (pure logic).
- [x] AC-3: d100 51+ finds; d10 1 to 9 Stone, 10 the jewel; 1 to 50 nothing (pure logic). The
      answer carries `d10`, and `d6` is null.
- [x] AC-4: A swing takes 10 energy and adds the find, saved together; shape pinned.
- [x] AC-5: Off-season 409 `out_of_season`, no pickaxe 409 `no_pickaxe`, under 10 energy 409
      `too_tired`; nothing changes.
- [x] AC-6: Parallel swings never go below 0 energy.
- [x] AC-7: The screen: one pickaxe swing, then the find or "Just dust. Try again." (no dice or
      numbers); greyed out with the reason when tired or without a pickaxe.
- [x] AC-8: New characters get a Pickaxe; the new items show in the inventory in order.
- [x] AC-9: Every `/me` route added here has a player-isolation case (spec 024).
- [x] AC-10: New art (Go mining icon, four tunnel icons and scenes, Pickaxe, Stone, four jewels)
      listed and preloaded.

Tests: `backend/tests/game/mining.test.ts`, `backend/tests/routes/mining.test.ts`,
`frontend/tests/mining.test.tsx`, plus isolation cases. Code: `backend/src/shared/tunnels.ts`,
`backend/src/game/mining.ts`, `backend/src/routes/mining.ts` (energy and find saved by
`routes/energy-action.ts`, shared with fishing), `frontend/src/activities.ts` and
`frontend/src/components/ActivityScreen.tsx` (one screen for ponds and tunnels). Art:
`frontend/scripts/draw-mining-art.py`.

## Open questions

None. Approved as written.
