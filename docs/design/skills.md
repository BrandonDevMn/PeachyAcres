# Skills

Rule prefix: `SKILL` · Numbers: `balance.skills` · Code: `backend/src/game/skills.ts`,
`routes/skills.ts` (`xpStatement`, level-ups), `frontend/src/skills.ts`, the skill event in
`src/api.ts` · Character level: [player.md](player.md)

Every activity has a skill. Trying earns XP, XP raises the level, and each level makes the activity
a little more likely to work. Skill levels add up to the character level (PLAYER-12).

## Rules

- **SKILL-1** Six skills: Fishing, Mining, Foraging, Farming, Ranching (cows and chickens) and
  Combat. Everyone starts each at level 1 with 0 XP.
- **SKILL-2** Every try the server accepts earns `balance.skills.xpPerTry` XP, whether or not it
  works: each cast, swing and forage; each animal milked or collected from; each dog sent; each Attack; and each hit taken in armor, for
  Combat, though not a miss. Each crop watered earns `balance.skills.xpPerWatering` (Water all counts each crop; planting
  earns none). A Wisdom rune multiplies all of it (MAGIC-4). A refused
  try earns nothing. The XP is added in the same write as the action, so two taps at once count once each.
  *Why watering earns less:* it takes a tenth of the energy (SKILL-16), and Farming went up ten times as fast (the user, 2026-12-25).
- **SKILL-19** XP from before XP grew counts ten times, Farming's too, so everyone keeps every level (the user's choice, 2026-12-25).
  *How it's stored:* `skills.xp` is what they had, `gained` everything since, and the total is `xp` × 10 + `gained`.
- **SKILL-3** Going from level L to L + 1 takes L × `balance.skills.xpPerLevel` XP. There is no top
  level.
- **SKILL-4** A skill's success chance is `balance.skills.baseChance` + its level, in percent, never
  above `balance.skills.maxChance`. It is the d100 for: a find (fishing, mining, foraging); milk or
  an egg from a fed animal (an unfed one never gives); a plant's
  fruit (Farming, FARM-8).
- **SKILL-15** Combat has no chance of its own to show: each level is a point on your chance to hit, on your defense and on
  your roll for who goes first (COMBAT-13, COMBAT-15), and it counts toward the character level.
- **SKILL-5** A blessed month adds its points on top of the skill's chance (TIME-8): March fishing
  at level 3 is base + 3 + the bonus.
- **SKILL-10** Every tool comes in ten tiers: Trusty, Stone, Copper, Iron, Gold, Diamond, Darksteel, Mythreal, Adamantine,
  Necronium (`shared/tools.ts`; the user's order and spelling). Trusty's id is `wooden`, its older name (BE-7).
  Any tool adds `balance.skills.toolBonus` points to its skill's chance (none for now), and each tier above
  Trusty adds `balance.skills.toolBonusPerTier` more (a Fishing pole, Watering can and Milk pail `balance.skills.gentlerBonusPerTier`), on top
  of the level and any blessing, up to the same maximum. The one in use counts (SKILL-13):
  Fishing pole, Pickaxe and Axe for finds; Watering can for a plant's fruit; Milk pail for milk,
  eggs and dog finds. A Sword has none: it hits more often and harder (COMBAT-11) and takes less energy (COMBAT-12). Armor comes in the nine
  from Stone up and is a tool in every rule here; it has none either, and blocks damage (COMBAT-16).
  *Why the smaller bonus:* with the bigger one a Necronium can gave a fruit nearly every time at level 1, so levels did nothing (the user, 2026-12-25).
- **SKILL-16** One use of a tool costs `balance.skills.toolEnergy` for its tier, the same for five of them: a go with a Fishing pole,
  Pickaxe or Axe (GATHER-8), an Attack (COMBAT-12), an animal milked or gathered from (ANIMAL-8) and a dog sent (DOG-4). A Watering
  can has its own, `balance.skills.waterEnergy`, a tenth of the others (FARM-11). Armor costs none.
  *Why:* the user wants every tool alike, with neighboring tiers sharing a cost, but watering every crop took a whole day's energy (2026-12-24).
- **SKILL-17** An enchanted tool (MAGIC-3) has its rune's numbers in every rule that uses them: energy, chance, chance to hit, wear, XP and damage (MAGIC-4, MAGIC-10).
- **SKILL-18** With Unbreaking a use takes less than 1 from the tool (MAGIC-4). Players only ever see whole uses left, counted at what a use takes on
  that tool and rounded up. The last use may take less than the others.
  *How it's stored:* `uses_left` is in a plain tool's uses and can be 249.25: quarters are exact in SQLite.
- **SKILL-11** Each tool has its own durability, starting at `balance.skills.toolDurability` for its
  tier, times `balance.skills.wateringCanLasts` for a Watering can. Every try the server accepts takes 1 from the tool in use, whether or not it works: a cast,
  swing or forage, each crop planted or watered, each animal milked
  or gathered from, each dog sent, and each Attack. A refused try takes nothing. It is saved
  in the same write as the action, so two at once never take a tool below 0.
- **SKILL-12** At 0 the tool breaks and is gone, after its last use counts in full. A toast says "Your
  Iron Pickaxe broke." Nothing is put in use in its place, even with others in the Bag.
- **SKILL-20** A Trusty tool never wears out: SKILL-11 and SKILL-12 pass it by, and it says "Never wears out" in place of its uses. A player has one of each at most (TOWN-4).
  It can't be enchanted (MAGIC-3), sold or thrown away (ITEM-7), given or put in a guild chest (GUILD-9).
  *Why:* nobody is ever stuck without a tool, and better ones are still worth making (the user's choice, 2026-12-28).
  *How:* a use takes 0 from it, so it goes through the same writes as any other. The API still says a number of uses, for older pages (BE-7).
- **SKILL-13** A player can own any number of each tool and picks which one is in use, for each of the
  six kinds (`POST /api/v1/me/tools/picks`). The server remembers it. With no tool of a kind, the
  first one they get is put in use for them. Before any pick is saved, the best one is in use.
  Owning some with none in use is 409 `no_tool_picked`, "Pick a pickaxe to use."
- **SKILL-14** A farm-wide action takes 1 for each crop, animal or dog, and stops when the tool breaks,
  as it does when energy runs out.
  *How it's stored:* the Bag's stack is the count; `tools` has a row for each one that has been used,
  and one with no row is new. `tool_picks` says which is in use (`routes/tools.ts`).

Skill levels don't change what a find is, Attack damage, energy costs or prices. (SKILL-6 is retired.)

## Where it shows

- **SKILL-7** Profile has a Skills section: a row per skill with its icon, "Mining · Level 3",
  and an XP bar ("120/300 XP"). No percentages: the word for it is on each action screen (ACT-17).
- **SKILL-8** Action screens show a small line above the button: "Mining Lv 3", with "120/300 XP" at its other
  end and a bar of the way to the next level. The word for the chance is on the button (ACT-17).
- **SKILL-9** Any action answer carrying a skill updates the page's skills; a level-up shows a toast,
  "Mining level 2!", (a character level-up's toast wins, PLAYER-15).

## Ideas / not now

- None yet.
