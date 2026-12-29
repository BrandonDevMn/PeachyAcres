# The Workbench and Kitchen pages

Rule prefix: `CRAFTUI` · Code: `frontend/src/components/WorkbenchScreen.tsx`, `Equation.tsx`, `craft-*` in
`index.css` · Game rules: [design/crafting.md](../design/crafting.md), [design/kitchen.md](../design/kitchen.md)

A cosy bench, blocky ingredients, a few knocks of the hammer, and a
proud moment with what you made.

- **CRAFTUI-1** Workbench is a tile in the launcher's Your farm section (SHELL-14). With none built, its
  page says "No workbench yet." and leads to Walter.
- **CRAFTUI-2** The page is the banner, then the recipes as a list: first "Planks" (CRAFTUI-8), then "Alchemy and magic" (CRAFT-8), then under a heading for each tier, "Stone tools and armor" to
  "Necronium tools and armor"; cutting a Diamond comes first under "Diamond tools and armor". Each is its name over an equation in pictures and numbers on one line (2 wood + 3 stone + 10
  energy = the tool), read aloud in words ("2 Wood Planks + 3 Stone + 100 energy = Stone Axe"). A number there
  isn't enough for is red. One that can be made now is edged in green and says "Ready to craft"; the others
  say what's missing ("Needs 1 more Stone", "Needs 100 energy").
- **CRAFTUI-3** Tapping a recipe asks first, in a pop-up: "Make a Stone Axe?", the equation, what the tool does
  (as TOWNUI-4), and "Craft · 100 energy", off with the reason under it when materials are short, or "Not now".
- **CRAFTUI-4** Crafting plays a short scene (`CRAFT_MS`): the ingredients hop onto the bench, three knocks
  shake it, and the tool pops up with "You made a Stone Pickaxe!". Tapping the scene skips it. With
  Reduce Motion the tool shows at once. It uses only the user's pictures. If the sheet is closed
  before the end, a toast says "+1 Stone Pickaxe".
- **CRAFTUI-5** After it: "Craft another", off with the reason when something has run out, and "Done". The
  footer's energy and the Bag are already up to date.
- **CRAFTUI-6** The Kitchen is the same page with its own tile, banner and words ("Ready to cook", "Cook · 1
  energy", "Cook another"). Its recipes are under "Recipes", and the pop-up says what eating the dish (drinking, for Coffee) gives.
- **CRAFTUI-7** Cooked Fish shows the Common fish the player has most of. With more than one kind in the Bag, its pop-up has a row of them,
  each with how many, and the one that goes in is marked; a tap picks another (COOK-2). With none, it needs "1 more Common fish".
- **CRAFTUI-8** Wood Planks have no energy in their equation. Their pop-up has a row of the woods in the Bag when there's more than one, Oak first however much there is
  of the others, then − / a number / + and All (INV-10) and "Craft 12". After it: "You made 12 Wood Planks!" and "Craft more", which goes back to the pop-up.
  *Why Oak first:* nobody should saw Cherry by accident.

## Ideas / not now

- None yet.
