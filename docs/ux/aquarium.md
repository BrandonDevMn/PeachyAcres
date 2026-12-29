# The Aquarium page

Rule prefix: `AQUAUI` · Code: `frontend/src/components/AquariumScreen.tsx`, `Tank.tsx`, `FishFacts.tsx`, `src/swim.ts` (how fish swim) · Game rules:
[design/aquarium.md](../design/aquarium.md)

- **AQUAUI-1** Aquarium is a tile in Your farm once it's built (SHELL-17), with its own banner. With none built, its page says "No
  aquarium yet." and leads to Walter.
- **AQUAUI-2** Under the banner (curved, SHELL-21), the page is the count ("3 of 10 fish") over a progress bar, two pill buttons
  side by side, "+ Add fish" and "− Remove fish", then the tank, as wide as the page and as tall as the room left
  above the bar (SHELL-22): the user's painting of open water, with
  the surface at the top and plants, rocks and sand at the bottom. Tapping the water does nothing, and a fish AQUAUI-10. An empty one says "No fish yet."
  *Why Remove fish too:* nobody has to catch a moving fish with a finger.
- **AQUAUI-3** Each fish in the tank swims on its own, with its item picture, `FISH_SIZE` points wide (the user's, 2026-12-28): across at its own speed and depth, with a
  gentle bob, turning to face the way it goes, and never leaving the water: above the sand, inside the glass. Where they swim is only on the phone.
- **AQUAUI-4** "Add fish" opens a pop-up of the fish in the Bag, as the Bag shows them: grid or list, search, sorts and rarity dots (INV-1, INV-16). A tap opens the
  fish's card, with how many (INV-10, never more than there's room for) and "Add 3"; they swim in
  from the side. It's off when the tank is full or the Bag has none, and the count says why ("10 of 10 fish · The tank is
  full", "0 of 10 fish · No fish in your Bag"), so the tank never moves to make room for it.
- **AQUAUI-5** "Remove fish" opens the same of the fish in the tank. A tap puts one back in the
  Bag. It's off when the tank is empty, which the tank says.
- **AQUAUI-6** With Reduce Motion on, the fish stay still, spread around the tank (DS-12).
- **AQUAUI-7** (device) Ten fish swim smoothly, with the bubbles, on the page and full screen.
- **AQUAUI-8** Bubbles rise from the plants on both sides to the surface, now and then, behind the fish; none with Reduce Motion on.
- **AQUAUI-9** A round button in the tank's corner fills the whole screen with it: the user's taller painting, with the same
  fish. The close button, or Escape, goes back.
- **AQUAUI-10** Tapping a fish in the tank, full screen too, opens a pop-up: its picture, number, name, line (LIB-15), rarity, set and what Gill pays, as in the Fishe-dex
  (DEX-5), with "Take out", which puts one of its kind back in the Bag, and Close. A tap finds the nearest fish, up to half as far again as its nose. The fish swim on behind it. VoiceOver has a
  button for each kind instead. *Why:* the user's choice (2026-12-28), now that they're bigger.

## Ideas / not now

- A palette button, to choose between backgrounds, once there are two or three (from the user's mockup, 2026-12-23).
