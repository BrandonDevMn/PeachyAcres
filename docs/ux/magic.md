# The Magic Table page

Rule prefix: `MAGICUI` · Code: `frontend/src/components/MagicTableScreen.tsx`, `WorkbenchScreen.tsx` (the scrolls), `ToolRows.tsx` · Game
rules: [design/magic.md](../design/magic.md)

- **MAGICUI-1** Magic Table is a tile in the launcher's Your farm section, after Alchemy (SHELL-14), with its own banner. With none, its page says
  "No magic table yet." and leads to Brewce. Spell scrolls come first, as recipes on the Workbench do (CRAFTUI-2 to CRAFTUI-5; "Make · 100 energy"),
  and the pop-up says what the spell does ("1 to 6 fire damage, 60 energy to cast"). Enchanting is under them.
- **MAGICUI-2** Each rune is a row, all 27 in one list (the user's choice): its name, the equation (rune + tool + energy = tool, shown with a tool of theirs that can take it), what it
  does ("25% less energy a use") and "Ready to enchant" or what it needs. It's off without the rune, or a tool to put it on.
- **MAGICUI-3** A tap asks which tool, each with its uses left, then says that the rune goes when the tool breaks, over "Enchant · 100 energy". With
  one tool there's no choosing. A toast says it's done.
- **MAGICUI-4** Under an enchanted tool's uses left are its rune's picture and what it does to that tool ("37 energy a use instead of 50", "+20%
  chance instead of +15%", "1,000 uses when new instead of 250"), wherever that very
  tool is listed: "Currently using", the picker, the Bag's Yours tab and the guild chest. Every page counts its own energy.
- **MAGICUI-5** An enchanted tool is a thing of its own on the pages. Its name has its rune's after it ("Iron Axe, Efficiency 1"), its numbers count
  the rune, and its picture has a soft, steady glow around its shape: blue for Efficiency, green for Luck, gold for Unbreaking, purple for Wisdom, pink for
  Fortune, sandy tan for Earth, orange for Fire, white for Wind, deep blue for Water. In the player's own Bag and the guild chest it has its own square and
  card, before the plain ones, and Compare works between the two (INV-7). A member's Bag and an admin's view don't tell them apart.

## Ideas / not now

- None yet.
