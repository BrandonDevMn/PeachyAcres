# The magic table: scrolls and enchanting

Rule prefix: `MAGIC` · Numbers: `balance.magic` · Code: `backend/src/routes/magic.ts`, `routes/workbench.ts` (scrolls), `shared/magic.ts`
(runes, spells) · Page: [ux/magic.md](../ux/magic.md) · Casting: [combat.md](combat.md) (COMBAT-19)

- **MAGIC-1** Brewce Charmwell (TOWN-2) sells one magic table per farm, for `balance.magic.cost` Oak Wood, Paper and Peachies, as Walter builds a
  workbench (CRAFT-1, CRAFT-2). Making or enchanting without one is 409 `no_magic_table`.
- **MAGIC-2** Spell scrolls are made there from `balance.magic.recipes`, for `energy` energy, exactly as at the workbench (CRAFT-4, CRAFT-6). The only
  one is the Firebolt Scroll, from Paper (CRAFT-8) and Coal.
- **MAGIC-3** Enchanting puts a rune on one tool the player owns, new or used, for `energy` energy
  (`POST /api/v1/me/magic-table/enchantments`). Any rune goes on any tool of any tier, but armor, with no energy
  or chance, only takes Unbreaking: else 400. It always works. The rune is used up, the tool keeps its uses, and a tool holds one enchantment: another
  is 409 `already_have`. When a new tool of that kind was in use, the enchanted one is in use now.
  *How it's stored:* on the tool's own row, `tools.rune` (SKILL-14); a new tool gets its row with it. Two taps at once use one rune.
- **MAGIC-4** There are three kinds of rune, each in three tiers (`balance.magic.runes`). Efficiency takes `energyOff` percent off the energy of a use
  (SKILL-16), rounded down, but never under `leastEnergy`. Luck adds `luck` points to the tool's chance (SKILL-10) or a Sword's chance to hit
  (COMBAT-13), up to the same most as ever. Unbreaking takes `wearOff` percent off what a use takes from the tool (SKILL-18).
- **MAGIC-5** When an enchanted tool breaks (SKILL-12), its rune is gone with it. The page says so before enchanting.
- **MAGIC-6** Nothing in the game gives a rune yet. Enchanting lists all of them anyway and says what each needs (the user's choice, 2026-12-24). An admin can
  add one to a Bag (ADMIN-4).
- **MAGIC-7** An enchanted tool goes in the guild chest and comes out with its enchantment, and is never taken for a plain one with the same
  uses left (GUILD-9).
- **MAGIC-8** Unbreaking on a used tool makes what it has left go further, so its uses left go up at once.

Nobody buys Paper, scrolls or runes (TOWN-2).

## Ideas / not now

- A way to find runes (the user, 2026-12-25: "nowhere yet").
- Several runes on one tool, or replacing one: the user chose one, for good (2026-12-25).
- More spells, and monsters weak to fire (COMBAT-20).
