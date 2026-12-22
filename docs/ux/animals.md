# Barns and Coops

Rule prefix: `ANIMALUI` · Code: `frontend/src/components/BarnsScreen.tsx`,
`CarpenterScreen.tsx`, `CowShop.tsx` · Game rules:
[design/animals.md](../design/animals.md) · Shared farm layout: [farm.md](farm.md)

Barns and Coops are consolidated farm-work pages. Every owned building and all of its contents are
visible on one page; farm-wide shortcuts sit above the individual controls.

## Barns

- **ANIMALUI-1** Barns is titled above a 120-point, artwork-only detailed pixel-art banner showing
  a farmer filling a feeding trough.
- **ANIMALUI-2** The farm-wide actions are “Milk all cows” and “Fill all troughs”. Their labels show
  eligible targets and total energy, Feed or both. Both remain visible, require confirmation, do as
  many as the player can pay for (“Milk all · 10 of 12 cows · 10 energy”), and are disabled with the
  reason in the label when there is nothing to do or not even one can be afforded.
- **ANIMALUI-3** “Milk all cows” targets every cow not yet milked today across every barn. It
  needs a Milk pail, and goes barn by barn as far as energy and the pail go. Its confirmation states
  the cow count and total energy. Normal fed-state, Ranching chance, XP and product rolls still
  apply independently to every cow.
- **ANIMALUI-4** “Fill all troughs” targets every empty barn trough. It goes barn by barn as
  far as Feed and energy go. Its confirmation states the trough count, Feed and total energy.
- **ANIMALUI-5** Every barn is fully expanded in numeric order. Its card shows “Barn N”, all stalls
  and the trough. Tapping a cow keeps its existing Milk, Rename and Move sheet. The trough keeps
  its individual Fill control. A barn has no Milk all of its own: one cow at a time, or
  every barn from the top.
- **ANIMALUI-6** “Add Barn” is the final control after every barn. It opens Walter’s shop rather
  than constructing directly; Walter continues to show the next cost and own the build
  confirmation.

## Coops

- **ANIMALUI-7** Coops is titled above a 120-point, artwork-only detailed pixel-art banner showing
  a farmer gathering eggs.
- **ANIMALUI-8** The farm-wide actions are “Gather all eggs” and “Fill all troughs”, following the
  same confirmed, as-many-as-you-can rules as Barns.
- **ANIMALUI-9** “Gather all eggs” targets every chicken not yet gathered from today across every
  coop. It needs a Milk pail, and goes coop by coop as far as energy and the pail go. Normal
  fed-state, Ranching chance, XP and egg rolls still apply independently.
- **ANIMALUI-10** “Fill all troughs” targets every empty coop trough, as far as Feed and energy go.
- **ANIMALUI-11** Every coop is fully expanded in numeric order. Its card shows “Coop N”, all nests
  and the trough. Tapping a chicken keeps its Gather, Rename and Move sheet. A coop
  has no Gather all of its own. Every trough keeps its individual Fill control.
- **ANIMALUI-12** “Add Coop” is the final control and opens Walter’s shop; it does not construct
  directly.

## Results, empty states and accessibility

- **ANIMALUI-13** A farm-wide result updates every building, the HUD and Bag together. One concise
  summary reports how many animals were processed and how many products were received, or how many
  troughs were filled. Individual actions retain their current feedback.
- **ANIMALUI-14** With no buildings, the title, banner and disabled action grid still appear, then
  the existing empty state and the Walter control. Empty buildings remain visible with empty
  stalls or nests.
- **ANIMALUI-15** Banners are decorative. Building headings, animal names and states, trough states,
  costs, disabled reasons and result summaries are available to assistive technology without
  relying on colour or the artwork.

## Ideas / not now

- Collapsing buildings is deferred; the chosen first version keeps all building contents expanded.
