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
  works: each cast, swing and forage; each crop watered (Water all counts each crop; planting and
  harvesting earn none); each animal milked or collected from; each Attack and each Run. A refused
  try earns nothing. A gather that starts a battle still earns its XP. The XP is added in the same
  write as the action, so two taps at once count once each.
  *Why the battle case:* the try and its energy counted (Claude's call while building; the user
  can change it).
- **SKILL-3** Going from level L to L + 1 takes L × `balance.skills.xpPerLevel` XP. There is no top
  level.
- **SKILL-4** A skill's success chance is `balance.skills.baseChance` + its level, in percent, never
  above `balance.skills.maxChance`. It is the d100 for: a find (fishing, mining, foraging); milk or
  an egg from a fed animal (an unfed one never gives); getting away with Run (Combat); an abundant
  harvest (Farming, FARM).
- **SKILL-5** A blessed month adds its points on top of the skill's chance (TIME-8): March fishing
  at level 3 is base + 3 + the bonus.
- **SKILL-10** Every tool comes in five tiers: Wooden, Stone, Iron, Gold, Diamond (`shared/tools.ts`).
  Each tier above Wooden adds `balance.skills.toolBonusPerTier` points to its skill's chance, on top
  of the level and any blessing, up to the same maximum. The best one the player has counts:
  Fishing pole, Pickaxe and Axe for finds; Watering can for abundant harvests; Milk pail for milk,
  eggs and dog finds; Sword for Run.

Skills don't change what a find is (the seasonal rolls), the d20 for a battle, Attack damage,
energy costs or prices. A higher level does mean fewer failed checks, so fewer battles. (SKILL-6 is retired.)

## Where it shows

- **SKILL-7** Profile has a Skills section: a row per skill with its icon, "Mining · Level 3",
  an XP bar ("12/30 XP") and the chance ("51%").
- **SKILL-8** Action screens show a small line under the button: "Mining Lv 3 · 52%", with the tool's
  bonus included (SKILL-10). Profile shows the chance without tools.
- **SKILL-9** Any action answer carrying a skill updates the page's skills; a level-up shows a toast,
  "Mining level 2!", kept up over the find's toast (a character level-up's toast wins, PLAYER-15).

## Ideas / not now

- None yet.
