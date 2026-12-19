# 045 The carpenter and barns

**Status:** Draft
**Last updated:** 2026-12-19

## Goal

A carpenter in Peachyville builds barns. Barns get their own menu on the farm, like Plots. Each
barn has 4 stalls and a feeding trough; animals and feed come in a later spec.

## Decided with the user (2026-12-19)

- **The carpenter is Walter McHammer** (the user's character). His page builds barns.
- **Barn 1 costs 100 Oak Wood, 100 Stone and 100 Gold.** Each barn after doubles all three
  (200/200/200, 400/400/400 ...). **No limit.**
- **A confirm first:** "Build Barn 1 for 100 Oak Wood, 100 Stone and 100 Gold?"
- **Players start with no barn.** The Farm's **Barns** row is hidden until the first barn.
- **A barn's page** shows 4 empty stalls and "Feeding trough: empty", with a note that animals
  are coming soon.

## Walter McHammer (the user's character, 2026-12-19)

- Town grid line: "Builds barns for your farm".
- Bio: "Walter is a good-natured carpenter who believes anything can be fixed with a hammer, a few
  nails and a cup of tea. He insists on giving every barn he builds a name and quietly wishes it
  good luck before leaving. His own garden shed has been under construction for eleven years."
- Greetings: "Well, knock on wood! Look who's here!" / "Fancy a barn? I've got just the boards for
  it." / "Measure twice, build once, tea whenever!"
- After building: "Nailed it! Your new barn is ready. I've already wished it good luck!"
- Can't afford: "We're a few planks short of a barn, I'm afraid. Come back when you've gathered a
  bit more!"
- Art (delivered): person-walter, menu-barns, barn-stall, barn-trough.

## Rules (proposed, to confirm)

1. **Where:** the carpenter is a tile in Peachyville; Barns sits on the Farm page after Plots.
2. **Building** takes the wood, stone and Gold and adds the barn in one step; short of any of
   them, the button is greyed with what's missing ("You need 40 more Stone"). A repeated tap
   builds one barn and charges once (the request names the barn, like plots).
3. **Barns menu:** "Barn 1", "Barn 2" ... each with "0 of 4 stalls" for now; a barn's page is
   titled "Barn 2" and goes back to Barns.
4. **Data:** a `barns` count per character (0 to start). Stalls and the trough get their own
   tables when animals are designed.

## Open questions

1. Approve the proposed rules above.
