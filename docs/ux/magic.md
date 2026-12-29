# The Magic Table page

Rule prefix: `MAGICUI` · Code: `frontend/src/components/MagicTableScreen.tsx`, `WorkbenchScreen.tsx` (the scrolls), `ToolRows.tsx` · Game
rules: [design/magic.md](../design/magic.md)

- **MAGICUI-1** Magic Table is a tile in the launcher's Your farm section, after Alchemy (SHELL-14), with its own banner. With none, its page says
  "No magic table yet." and leads to Brewce. Spell scrolls come first, as recipes on the Workbench do (CRAFTUI-2 to CRAFTUI-5; "Make · 100 energy"),
  and the pop-up says what the spell does ("1 to 6 fire damage, 60 energy to cast"). The Enchanting card is under them.
- **MAGICUI-2** Enchanting is one card (the user's idea): a Rune square + an Item square = the result, over "Enchant · 100 energy". Tapping a square opens a picker.
  Runes are the ones in the Bag, with what each does; with none it says so, and that they're made further down (MAGICUI-6). "See all 24 in the library" is always there. Items are the tools and armor with no
  rune, each with its uses left. Either can be picked first, and the other picker then has only what goes with it (MAGIC-3). Tapping a filled square picks again.
- **MAGICUI-3** With both picked, the result glows (MAGICUI-5) and the card says its name, what changes ("37 energy a use instead of 50") and that the rune goes when
  it breaks. The button does it in one tap. A toast says it's done and both squares are empty again; a refusal is shown in the server's words and keeps them.
- **MAGICUI-4** Under an enchanted tool's uses left are its rune's picture and what it does to that tool ("37 energy a use instead of 50", "+20%
  chance instead of +15%", "1,000 uses when new instead of 250"), wherever that very
  tool is listed: "Currently using", the picker, the Bag's Yours tab and the guild chest. Every page counts its own energy.
- **MAGICUI-5** An enchanted tool is a thing of its own on the pages. Its name has its rune's after it ("Iron Axe, Efficiency 1"), its numbers count
  the rune, and its picture has a soft, steady glow around its shape: blue for Efficiency, green for Luck, gold for Unbreaking, purple for Wisdom, sandy
  tan for Earth, orange for Fire, white for Wind, deep blue for Water. In the player's own Bag and the guild chest it has its own square and
  card, before the plain ones, and Compare works between the two (INV-7). A member's Bag and an admin's view don't tell them apart.
- **MAGICUI-6** Under Enchanting is Runes, with a button for each tier (Tier 1 chosen) over that tier's eight, as recipes like the scrolls (MAGIC-11). The pop-up says what the
  rune does. For a Water rune the equation says Common fish, "Needs 4 more Common fish" counts every kind together, and the pop-up says which go in, from the
  kind there's most of: "Uses 6 Puddle Perch and 4 Acorn Chub".

## Ideas / not now

- All the runes as a list of rows, with or without them: before the card, and a long way to scroll (the user, 2026-12-25).
