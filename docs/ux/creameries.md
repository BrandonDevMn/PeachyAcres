# The Creamery page

Rule prefix: `CREAMUI` · Code: `frontend/src/components/CreameryScreen.tsx`, `MachinesScreen.tsx` (shared with
smelters), `Equation.tsx` · Game rules: [design/creameries.md](../design/creameries.md)

The same page as [Smelters](smelters.md), with the creamery's own words and pictures.

- **CREAMUI-1** Creamery is a tile in the launcher's Your farm section, after Smelters (SHELL-14), with its own
  banner. With none built, its page says "No creameries yet." and leads to Walter.
- **CREAMUI-2** Every creamery is a card, in order: its picture (empty, at work, or with its lid on when something is
  ready), its number, what it's doing in words ("Empty", "Making Cheese. Ready tomorrow.", "Cheese ready"),
  and the one thing to do: Load, Take, or nothing while it works. "Add Creamery" after them opens Walter's shop.
- **CREAMUI-3** Above them, "Take all" and "Load all", as on Smelters (SMELTUI-3).
- **CREAMUI-4** Load and Load all ask "What do you want to load?" in a pop-up, as on Smelters (SMELTUI-4). For one
  creamery, each recipe there's enough for says how much of both its things you have ("You have 2 Milk and 1 Thistle").

## Ideas / not now

- None yet.
