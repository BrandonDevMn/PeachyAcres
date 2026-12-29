# The magic table: scrolls and enchanting

Rule prefix: `MAGIC` · Numbers: `balance.magic` · Code: `backend/src/routes/magic.ts`, `routes/workbench.ts` (scrolls), `shared/magic.ts`
(runes, spells) · Page: [ux/magic.md](../ux/magic.md) · Casting: [combat.md](combat.md) (COMBAT-19)

- **MAGIC-1** Brewce Charmwell (TOWN-2) sells one magic table per farm, for `balance.magic.cost` Wood Planks, Paper and Peachies, as Walter builds a
  workbench (CRAFT-1, CRAFT-2). Making or enchanting without one is 409 `no_magic_table`.
- **MAGIC-2** Spell scrolls are made there from `balance.magic.recipes`, for `energy` energy, exactly as at the workbench (CRAFT-4, CRAFT-6). The only
  one is the Firebolt Scroll, from Paper (CRAFT-8) and Coal.
- **MAGIC-3** Enchanting puts a rune on one tool the player owns, new or used, for `energy` energy
  (`POST /api/v1/me/magic-table/enchantments`). Any tier but a Trusty one, whose rune would last for good (SKILL-20). Unbreaking and Wisdom go on
  every tool and armor; Efficiency and Luck on every tool but armor, which has no energy or chance; an element on a Sword or armor. Anything else is 400. It always works. The rune is used up, the tool keeps its uses, and a tool holds one enchantment: another
  is 409 `already_have`. When a new tool of that kind was in use, the enchanted one is in use now.
  *How it's stored:* on the tool's own row, `tools.rune` (SKILL-14); a new tool gets its row with it. Two taps at once use one rune.
- **MAGIC-4** There are eight kinds of rune, each in three tiers (`balance.magic.runes`). Efficiency takes `energyOff` percent off the energy of a use
  (SKILL-16), rounded down, but never under `leastEnergy`. Luck adds `luck` points to the tool's chance (SKILL-10) or a Sword's chance to hit
  (COMBAT-13), up to the same most as ever. Unbreaking takes `wearOff` percent off what a use takes from the tool (SKILL-18). Wisdom multiplies the XP
  of every use by `xpTimes`: each crop watered and each hit taken in armor too (SKILL-2). The elements are MAGIC-10's.
- **MAGIC-5** When an enchanted tool breaks (SKILL-12), its rune is gone with it. The page says so before enchanting.
- **MAGIC-6** Runes come only from making them (MAGIC-11), and from an admin (ADMIN-4). Enchanting lists all of them and says what each needs.
- **MAGIC-11** A rune is made at the magic table, for `energy` energy, as a scroll is (MAGIC-2), from `balance.magic.recipes`. The wood is its tier: Maple 1, Willow 2,
  Cherry 3. The other thing is its kind: Honey for Efficiency, Four-Leaf Clover for Luck, Walnut for Unbreaking, Owl Feather for Wisdom, Stone for Earth, Coal for
  Fire, Egg for Wind, and any Common fish for Water, which can be mixed: `with` then says how many of each, and they have to come to what the recipe takes.
  Without `with` it's all Trout. It always works.
  *Why mixed:* ten of one kind of fish out of twelve would take far longer than ten of anything else.
- **MAGIC-7** An enchanted tool goes in the guild chest and comes out with its enchantment, and is never taken for a plain one with the same
  uses left (GUILD-9).
- **MAGIC-8** Unbreaking on a used tool makes what it has left go further, so its uses left go up at once.
- **MAGIC-9** Four elements, one for each season (`balance.magic.elements`): Earth for Spring, Fire for Summer, Wind for Fall, Water for Winter.
  The seasons do nothing with them yet.
- **MAGIC-10** An element rune on a Sword adds `damage` to its damage bonus (COMBAT-14), and all of that Sword's damage is that element
  (COMBAT-20). On armor it blocks `block` more of a hit of that element, and nothing more of any other (COMBAT-21).
  *Why the page doesn't say armor's does nothing yet:* the user's choice (2026-12-25). The library does.

Brewce buys Paper, scrolls and runes (TOWN-2).

## Ideas / not now

- Several runes on one tool, or replacing one: the user chose one, for good (2026-12-25).
- More spells, and monsters weak to fire (COMBAT-20).
- What each season does with its element, and monsters' elements and weaknesses (COMBAT-20, COMBAT-21; the user: "soon").
- Fortune, a kind of rune that moved points to a stage's later finds and made rare fish likelier: taken out for now by the user (2026-12-28; migration 0051 took the
  few there were). Ideas for it since, to reach more tools: a chance of 2 of what you get, or 5, 10 or 15 added to the roll for what you find, never past Rare for a fish.
- Protection for armor, blocking 1, 2 or 3 more of any hit ("no protection for now", the user, 2026-12-25).
