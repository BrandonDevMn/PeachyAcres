# 045 The carpenter and barns

**Status:** Draft
**Last updated:** 2026-12-19

## Goal

A carpenter in Peachyville builds barns. Barns get their own menu on the farm, like Plots. Each
barn has 4 stalls and a feeding trough; animals and feed come in a later spec.

## Decided with the user (2026-12-19)

- **The carpenter** is a new townsperson, designed by the user (prompt given; name, lines and art
  pending). Their page builds barns.
- **Barn 1 costs 100 Oak Wood, 100 Stone and 100 Gold.** Each barn after doubles all three
  (200/200/200, 400/400/400 ...). **No limit.**
- **A confirm first:** "Build Barn 1 for 100 Oak Wood, 100 Stone and 100 Gold?"
- **Players start with no barn.** The Farm's **Barns** row is hidden until the first barn.
- **A barn's page** shows 4 empty stalls and "Feeding trough: empty", with a note that animals
  are coming soon.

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

1. The carpenter's name, bio, lines and art (from the user).
2. Approve the proposed rules above.
