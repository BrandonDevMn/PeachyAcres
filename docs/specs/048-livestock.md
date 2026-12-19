# 048 Livestock: the dealer, cows, feed and milk

**Status:** Draft
**Last updated:** 2026-12-19

## Goal

A livestock dealer in Peachyville sells cows and feed and buys milk. Cows live in barns (spec
045), eat from the barn's trough, and give milk.

## Decided with the user (2026-12-19)

- **The dealer** is a new townsperson designed by the user (prompt given; character and art
  pending). Cow art in a cozy 90s farm-sim style (the user's inspiration: Harvest Moon).
- **The dealer sells:** a free starter **Milk pail** (like the other tools), **feed for 1 Gold**,
  and **cows for 250 Gold** each. **The dealer buys milk for 20 Gold** (Claude's pick, "for now").
- **Cows go in the first open stall** (lowest barn with room). No barn: "Build a barn first";
  every stall full: "Your barns are full".
- **The trough:** 1 feed fills a barn's trough, costing 1 energy. One full trough feeds every cow
  in that barn for the night; it empties when you sleep.
- **Milking:** once per cow per day, 1 energy, needs the Milk pail. A cow that was fed last night
  gives milk on a **50%** roll; an unfed cow never does (0%). **Milk all** per barn milks every
  cow not milked today, as far as energy goes.
- **Names:** a new cow gets a random cute name; rename any time with the typed-name rules
  (3–20 characters, the word filter, spec 047). Cow names can repeat.
- **Moving:** a cow can move to another barn with an open stall, free. Its fed and milked state
  for today stays with it.
- **No selling cows** for now.

## Rules (proposed, to confirm)

1. **Days:** "last night" is the player's own calendar (spec 019). Sleeping marks every cow in a
   barn with a full trough as fed for the new day, and empties those troughs. A cow bought today
   can be milked tomorrow if its trough is filled tonight.
2. **The 50% roll:** a d100, 51 or more gives 1 Milk (like the other gathers); energy is spent
   either way, and the cow counts as milked for the day. No monster roll while milking.
3. **Filling** a trough that's already full is refused ("Already full"); feed comes from the Bag.
4. **A barn's page:** each stall shows the cow's picture and name (or "Empty stall"), and whether
   it's been milked today; tapping a cow opens a sheet with Milk, Rename and Move. The trough
   shows Full or Empty with a Fill button.
5. **Feed** is bought with the − / + picker like seeds; the cow and the Milk pail one at a time.
6. **Bag:** Milk in a new "Animal goods" group; Feed and the Milk pail in Tools ... (feed under a
   new "Animal care" group); cows are not Bag items.
7. **Data:** a `cows` table (id, farm, barn, stall, name, fed day, milked day) and a trough
   column per barn; old pages never read them.

## Open questions

1. The dealer's character and art (from the user).
2. Approve the proposed rules above.
