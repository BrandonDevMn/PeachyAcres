# The Aquarium page

Rule prefix: `AQUAUI` · Code: `frontend/src/components/AquariumScreen.tsx`, `src/swim.ts` (how fish swim) · Game rules:
[design/aquarium.md](../design/aquarium.md)

- **AQUAUI-1** Aquarium is a tile in Your farm once it's built (SHELL-17), with its own banner. With none built, its page says "No
  aquarium yet." and leads to Walter.
- **AQUAUI-2** Under the banner, the page is the count ("3 of 10 fish") and two buttons side by side, "Add fish" and "Remove fish", then the
  tank: a blue box as wide as the page. Tapping the tank does nothing. An empty one
  says "No fish yet."
  *Why buttons and not the fish:* nobody has to catch a moving fish with a finger (the user's choice, 2026-12-23).
- **AQUAUI-3** Each fish in the tank swims on its own, with its item picture: across at its own speed and depth, with a
  gentle bob, turning to face the way it goes, and never leaving the box. Where they swim is only on the phone.
- **AQUAUI-4** "Add fish" opens a pop-up of the fish in the Bag, with how many of each. A tap adds one, and it swims in
  from the side. It's off when the tank is full ("The tank is full") or the Bag has none ("No fish in your Bag").
- **AQUAUI-5** "Remove fish" opens a pop-up of the fish in the tank, with how many of each. A tap puts one back in the
  Bag. It's off when the tank is empty ("No fish yet").
- **AQUAUI-6** With Reduce Motion on, the fish stay still, spread around the tank (DS-12).
- **AQUAUI-7** (device) Ten fish swim smoothly.

## Ideas / not now

- None yet.
