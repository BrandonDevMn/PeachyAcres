# The Workbench page

Rule prefix: `CRAFTUI` · Code: `frontend/src/components/WorkbenchScreen.tsx`, `craft-*` in
`index.css` · Game rules: [design/crafting.md](../design/crafting.md)

Animal Crossing meets Minecraft: a cosy bench, blocky ingredients, a few knocks of the hammer, and a
proud moment with what you made.

- **CRAFTUI-1** Workbench is a tile in the launcher's Your farm section (SHELL-14). With none built, its
  page says "No workbench yet." and leads to Walter.
- **CRAFTUI-2** The page is the banner, then the recipes as a grid of square, blocky cards, two across,
  each the tool's picture and name. One that can be made now is in full colour, edged in green and
  says "Ready to craft"; the others' pictures are faded and say what's missing ("Needs 1 more Stone",
  "Needs 10 energy").
- **CRAFTUI-3** Tapping a card opens a sheet: what the tool does (as TOWNUI-4), the ingredients in square
  slots with "2 / 3" (have / need), and one button, "Craft · 10 energy", off with the reason under it.
- **CRAFTUI-4** Crafting plays a short scene (`CRAFT_MS`): the ingredients hop onto the bench, three knocks
  shake it, and the tool pops up with "You made a Stone Pickaxe!". Tapping the scene skips it. With
  Reduce Motion the tool shows at once. It uses only the user's pictures. If the sheet is closed
  before the end, a toast says "+1 Stone Pickaxe".
- **CRAFTUI-5** After it: "Craft another", off with the reason when something has run out, and "Done". The
  footer's energy and the Bag are already up to date.

## Ideas / not now

- None yet.
