# The Bonfire page

Rule prefix: `FIREUI` · Code: `frontend/src/components/BonfireScreen.tsx`, `FullScreen.tsx` (shared with the
[aquarium](aquarium.md)), `index.css` · Game rules: [design/bonfire.md](../design/bonfire.md)

- **FIREUI-1** Bonfire is a tile in Your farm once it's built (SHELL-17), with its own banner. With none built, its page says "No
  bonfire yet." and leads to Walter.
- **FIREUI-2** Under the banner (curved, SHELL-21), the page is only the fire: the user's painting of a clearing at night, as wide as
  the page and as tall as the room above the bar (SHELL-22), burning on its logs. Tapping it does nothing.
  *How:* the fire is placed on the painting, not on the box, so it stays on the logs whatever the phone's shape.
- **FIREUI-3** The fire flickers through the user's four flames, leaning one way, up, the other way and low, each fading into the
  next, while it sways from its foot. A warm glow around it swells and dims, and sparks drift up.
  *Why the light changes gently and the shapes don't flash:* a screen that flashes can hurt people with epilepsy.
- **FIREUI-4** A round button in the corner fills the whole screen with it: the user's taller painting, burning the same way. The close
  button, or Escape, goes back.
- **FIREUI-5** With Reduce Motion on, one flame stands still, with its glow and no sparks (DS-12).
- **FIREUI-6** (device) The fire burns smoothly, on the page and full screen.

## Ideas / not now

- None yet.
