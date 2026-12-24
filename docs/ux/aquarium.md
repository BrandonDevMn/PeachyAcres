# The Aquarium page

Rule prefix: `AQUAUI` · Code: `frontend/src/components/AquariumScreen.tsx`, `src/swim.ts` (how fish swim) · Game rules:
[design/aquarium.md](../design/aquarium.md)

- **AQUAUI-1** Aquarium is a tile in Your farm once it's built (SHELL-17), with its own banner. With none built, its page says "No
  aquarium yet." and leads to Walter.
- **AQUAUI-2** Under the banner (curved, SHELL-21), the page is the count ("3 of 10 fish") over a progress bar, two pill buttons
  side by side, "+ Add fish" and "− Remove fish", then the tank, as wide as the page and as tall as the room left
  above the bar (SHELL-22): the user's painting of open water, with
  the surface at the top and plants, rocks and sand at the bottom. Tapping the water does nothing. An empty one says "No fish yet."
  *Why buttons and not the fish:* nobody has to catch a moving fish with a finger (the user's choice, 2026-12-23).
- **AQUAUI-3** Each fish in the tank swims on its own, with its item picture: across at its own speed and depth, with a
  gentle bob, turning to face the way it goes, and never leaving the water: above the sand, inside the glass. Where they swim is only on the phone.
- **AQUAUI-4** "Add fish" opens a pop-up of the fish in the Bag, with how many of each. A tap adds one, and it swims in
  from the side. It's off when the tank is full or the Bag has none, and the count says why ("10 of 10 fish · The tank is
  full", "0 of 10 fish · No fish in your Bag"), so the tank never moves to make room for it.
- **AQUAUI-5** "Remove fish" opens a pop-up of the fish in the tank, with how many of each. A tap puts one back in the
  Bag. It's off when the tank is empty, which the tank says.
- **AQUAUI-6** With Reduce Motion on, the fish stay still, spread around the tank (DS-12).
- **AQUAUI-7** (device) Ten fish swim smoothly, with the bubbles, on the page and full screen.
- **AQUAUI-8** Bubbles rise from the plants on both sides to the surface, now and then, behind the fish; none with Reduce Motion on.
- **AQUAUI-9** A round button in the tank's corner fills the whole screen with it: the user's taller painting, with the same
  fish. The close button, or Escape, goes back.

## Ideas / not now

- A palette button, to choose between backgrounds, once there are two or three (from the user's mockup, 2026-12-23).
