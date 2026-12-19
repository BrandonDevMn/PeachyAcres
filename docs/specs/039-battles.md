# 039 Battles

**Status:** Built (2026-12-18; on-device check pending)
**Last updated:** 2026-12-18

> **Changed by 053** (2026-12-19): Run is a d100 that escapes on 49% + the Combat level (was a d20 of 11+); each Attack and Run gives 1 Combat XP; a gather that starts a battle still gives its gather XP.

## Goal

Friendly, turn-based fights that sometimes interrupt fishing, mining and foraging: Rattlebones
in the tunnels, the Pond Serpent at the ponds, Sasquatch in the woods. Never on the farm. From
the user's combat handoff (`docs/ux-handoff/combat/`). Cozy and playful, never gory.

## Decided with the user (2026-12-18)

- **When:** every fish, mine or forage that is allowed (in season, has the tool, has 10 energy)
  also rolls **a d20; on a 1 a battle starts** (1 in 20). *Changed by spec 042 (2026-12-19): 1 to 4 starts one (20%); 1-2 in September, 1-6 in October.* The battle replaces that go's find:
  **the 10 energy is spent once**, nothing is found, no other dice are used.
- **Enemies** (all the same numbers for now): **6 health.**

  | Where | Enemy | Drops on a win |
  | ----- | ----- | -------------- |
  | Tunnels (spec 025) | Rattlebones | Bone |
  | Ponds (specs 020, 021) | Pond Serpent | Serpent Scale |
  | Woodlands (spec 037) | Sasquatch | Tuft of Fur |

- **Your turn first.** **Attack:** a d4+1 (2 to 5 damage). If the enemy still has health, it
  **hits back with a d2** (1 or 2 damage).
- **Item:** nothing can be used yet; the sheet says so and costs no turn.
- **Run:** a d20; **11 or more escapes** (no drop, no extra cost). Otherwise the enemy hits back
  (d2) and the battle goes on.
- **Win:** one of the enemy's drop, nothing else. Marnie McKeepsake buys drops (spec 040).
- **Lose** (your health reaches 0): you're back to **1 health and 0 energy**, sent to the farm;
  no Gold or items lost. Sleeping fills both up as usual (spec 022).
- **You:** your character's portrait in a frame, lower left (no new body art).

## Rules

1. **Health is the character's** (spec 018): battles lower it; only sleeping or losing changes
   it otherwise. A battle never sends health below 0; losing sets it to 1.
2. **One battle at a time.** While one is on, the same three gathers and sleeping answer 409
   `in_battle` and change nothing. Everything else (looking around, the Bag, shops) still works.
   The Crossroads and the place's screen show "You're in a battle!" with a Back to the battle
   button. Reloading, restarting the app or a second device shows the same battle, never a new
   roll.
3. **A turn** is one request with the battle's id, the turn number it was shown, a request id
   made by the app, and the action. The server rolls, applies and saves the whole turn at once
   (one D1 batch with conditions on the battle's turn and status), so:
   - the same request sent twice gets the first answer again (nothing happens twice);
   - an old turn number gets 409 `stale_turn` with the battle as it is now;
   - two turns at once: one wins, the other gets `stale_turn`.
4. **What a turn says**, in order, for the screen: "You hit Rattlebones for 4!", "Rattlebones hits
   you for 2!", "You got away!", "You couldn't get away!", "Rattlebones runs off! You found a
   Bone." / "You won! You found a Bone.", "You're worn out... You head home to rest."
5. **The screen** (the handoff's diagonal layout): the place's scene as the background; the enemy
   upper right (its frames: idle, attack, hit, defeated); your portrait in a frame lower left;
   enemy name and health upper left, your name and health lower right, as bars with numbers;
   under the scene the battle message (read once by VoiceOver) and three buttons, **Attack,
   Item, Run**, 44 points or more, one-handed. The tab bar and the activity's own button are
   hidden. Animations play only after the server answers (a short lunge, a flash on a hit);
   Reduce Motion skips them.
6. **The end:** a card says what happened and the drop, with **Continue**, which goes back to
   the place (after a win or escape) or to the farm (after losing). Coming back later never
   gives the drop again.
7. **No battles on the farm**, nor from sleeping or shops.

## Data

Migration `0009_battles.sql` (added before the code, applied live first; old code ignores it):

- `battles`: `id` (text, primary key), `farm_id`, `enemy` (`rattlebones` / `pond-serpent` /
  `sasquatch`), `place_id` (the pond, tunnel or woodland), `enemy_hp`, `enemy_hp_max`, `turn`
  (starts at 0), `status` (`active` / `won` / `fled` / `lost`), `last_request_id`,
  `last_answer` (the last turn's answer, as JSON, for repeats), `created_at`, `updated_at`.
- A unique index on `farm_id` where `status = 'active'`: two battles at once can't exist.
- Deleting a character (spec 009) deletes its battles.

## API

| Method | Path | Request | Response | Errors |
| ------ | ---- | ------- | -------- | ------ |
| POST | the three gathers | as today | as today, plus `battle` (the new battle) when one starts; then `find` is null and `roll` is 0 | 409 `in_battle` |
| GET | `/api/v1/me/battle` | none | 200 `{ "battle": Battle \| null }` (the active one) | 401 |
| POST | `/api/v1/me/battle/turns` | `{ "battleId", "turn", "requestId", "action": "attack" \| "item" \| "run" }` | 200 `{ "battle", "events": [...], "stats", "items"? }` | 400, 404, 409 `stale_turn` / `no_usable_item` / `not_in_battle` |
| POST | `/api/v1/me/sleep` | as today | as today | 409 `in_battle` |

`Battle`: `{ id, enemy, placeId, enemyHp, enemyHpMax, turn, status, drop? }`. New codes
`in_battle`, `stale_turn`, `no_usable_item`, `not_in_battle` join spec 011's list. The battle
routes get player-isolation cases (spec 024). Existing gather answers keep every field.

## Art (requested 2026-12-18)

Enemy frames `enemy-rattlebones-1` to `-4`, `enemy-pond-serpent-1` to `-4`,
`enemy-sasquatch-1` to `-4` (idle, attack, hit, defeated; 48 x 48 on magenta). Backgrounds are
the places' scenes. No player body art.

## Edge cases

- A battle left open for days stays open until finished (no timers). Sleeping is blocked until
  it ends, so a player must win, run or lose first.
- Losing from a failed run works like losing from a hit.
- Old pages (before this spec) show "Nothing bit" for a battle start; after a reload they see it.

## Acceptance criteria

- [x] AC-1: Each place starts its own enemy on a d20 of 1 (boundaries 1 and 2); never from the
      farm or sleep; energy spent once; no find on a battle (pure logic and routes).
- [x] AC-2: Attack: d4+1 boundaries; lethal hits get no hit back; enemy d2 boundaries.
- [x] AC-3: Run: 10 fails (enemy hits back), 11 escapes with no drop.
- [x] AC-4: Item: 409 `no_usable_item`, no turn used.
- [x] AC-5: Win gives the right drop once; lose sets 1 health and 0 energy, keeps Gold and items.
- [x] AC-6: One active battle; gathers and sleep answer `in_battle`; reload resumes.
- [x] AC-7: Repeated request id gets the same answer; stale turn and racing turns are safe.
- [x] AC-8: Isolation cases for the battle routes.
- [x] AC-9: The battle screen: layout, buttons, messages, item sheet, end card, resume, Reduce
      Motion, VoiceOver, 320 to 430 points.
- [x] AC-10: Migration 0009 applied before the code; existing tests still pass.

## Open questions

None, once the art arrives.

## Notes from building

- Built 2026-12-18. Migration 0009 applied live before the code (d1_migrations updated).
- Battle dice are their own stream (`createApp`'s 4th argument), so the gathers' dice and their
  tests stay as they were; production passes real randomness for both. Tests without battle dice
  never meet an enemy.
- The intro line is "{Enemy} blocks your way!" (not in the handoff; harmless words). The "You're
  in a battle" banner sits above every page, so the Bag and shops still work.
- Tests: `backend/tests/game/battle.test.ts`, `backend/tests/routes/battle.test.ts`,
  `frontend/tests/battles.test.tsx`, plus isolation cases and updated counts.
