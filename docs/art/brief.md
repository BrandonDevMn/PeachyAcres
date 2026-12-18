# Peachy Acres art brief

For an artist (or an image AI) drawing the game's pictures. Peachy Acres is a cozy, menu-based
farming game for phones, in a warm peach colour scheme.

## What to deliver

Five sheets. For each one there is a **template** (magenta squares with each picture's name
under it) and a **current** sheet (today's art in the same grid, for reference). Draw each
picture inside its magenta square and send back the whole sheet.

| Sheet | Pictures | Template size | Each square |
| ----- | -------- | ------------- | ----------- |
| `1-places` | 21 menu, place and farm icons | 1264 x 976 | 192 x 192 (a 48 x 48 icon at 4x) |
| `2-characters` | 21 player portraits | 1264 x 976 | 192 x 192 |
| `3-items-and-ui` | 22 items, stats, months, people | 1264 x 976 | 192 x 192 |
| `4-animations` | 8 animation frames (new) | 848 x 496 | 192 x 192 |
| `5-scenes` | 16 scene frames | 1616 x 1648 | 384 x 360 (a 256 x 240 scene at 1.5x) |

Rules for the returned sheet (so it can be cut up automatically):

1. **Keep the grid.** Same layout and shape as the template. A different overall size is fine
   (it is scaled back), but every picture must stay inside its own square.
2. **Background stays magenta** (#FF00FF) around icons, or transparent. Don't use magenta or
   hot pink inside a picture (the pink Sprong blossom and Bloomstone should be a softer pink).
   Scenes fill their whole square: no magenta.
3. **One picture per square, centred**, filling most of it. Leave a square plain magenta to keep
   today's picture.
4. Labels under the squares can stay or go.

## Style

- **Pixel art**, made to be shown at 48 x 48 (icons) or 256 x 240 (scenes, up to 64 colours). Each "pixel" of the
  art should be a clear 4 x 4 block on the icon sheets (3 x 3 on scenes). Hard edges, no blur, no
  anti-aliasing, no gradients that need more than a few shades.
- **At most 32 colours per picture.** A dark brown outline (#34241C) around shapes reads best on
  the peach background.
- **Cozy and bright**: warm light from the top left, friendly faces, rounded shapes.
- **Menu and place icons** (sheet 1) are little square scenes with rounded corners, like app
  icons. **Items, stats and months** (sheet 3) are single objects on a transparent background.
  **People and characters** are head-and-shoulders portraits on a soft square backdrop.
- Must read when small: on screen they are 40 to 56 points (about 2 cm on a phone).

## Sheet 1: places

| Name | What it shows |
| ---- | ------------- |
| menu-crossroads | A dirt crossroads with a wooden signpost, grass and flowers. The main menu. |
| menu-peachyville | A tiny town: town hall with a clock tower, a fountain, shops. |
| menu-your-page | A friendly farmer waving (the player's own page). |
| menu-inventory | A leather backpack. |
| menu-profile | A name badge / ID card with a little portrait. |
| menu-settings | Two gears. |
| menu-fishing | A fishing scene: water with a rod and a jumping fish. "Go fishing". |
| menu-mining | A rocky cave wall with a pickaxe and glints of ore. "Go mining". |
| menu-sleep | A cozy bed at night, a starry window, "Zz". |
| menu-puddlewick-pond | Spring pond: lily pads, pink blossoms, rain-fresh green. |
| menu-sizzlewater-pond | Summer pond: bright sun, warm turquoise water, sunny grass. |
| menu-tumbleleaf-pond | Autumn pond: orange leaves floating, golden-brown grass. |
| menu-shiverdeep-pond | Winter pond: frozen over, snow, a dark fishing hole in the ice. |
| menu-sproutstone-tunnel | Cave mouth with tangled roots, flowering vines, pink crystals. |
| menu-sizzlepeak-tunnel | Warm cave mouth: glowing orange rocks, steaming cracks, red jewels. |
| menu-crumblebrook-tunnel | Rustic cave: fallen leaves, golden minerals, big mushrooms. |
| menu-shiverrock-tunnel | Freezing cave: icicles, frozen pools, blue crystals. |
| farm-cottage | A classic farm cottage with a red roof and a garden. |
| farm-tech-dome | A futuristic glass dome farm. |
| farm-swamp-hut | A hut on stilts in a misty swamp. |
| farm-desert-oasis | A farm by a palm-tree oasis in the desert. |

## Sheet 2: characters (the player picks one)

Head-and-shoulders portraits, each on a soft square backdrop, all in the same style:
robot, farmer, knight, witch, wizard, vampire, ghost, fairy, archer, pirate, viking, soldier,
plague doctor (beaked mask, hat), mushroom person, fox, dryad (tree spirit), frog, beekeeper,
cactus, rogue (hooded), lilac (a flower person in purple).

## Sheet 3: items and interface

| Name | What it shows |
| ---- | ------------- |
| item-gold | A gold coin with a leaf mark (the money). |
| item-fishing-pole | A starter wooden fishing rod with a reel and line, on its own. |
| item-pickaxe | A starter pickaxe: wooden handle, iron head. |
| item-trout | A rainbow trout: olive back, pink stripe, speckles. |
| item-bloom-bass | Spring fish: a green bass with pink blossom-like spots. |
| item-sunburn-trout | Summer fish: a red-orange trout with a sunny yellow belly. |
| item-pumpkin-perch | Autumn fish: an orange perch with dark pumpkin-rib stripes. |
| item-frostbite-flounder | Winter fish: a pale blue, round, flat flounder with frosty speckles. |
| item-stone | A plain grey rock. |
| item-bloomstone | Spring jewel: a soft pink cut gem with a tiny flower glint. |
| item-sunburst-ruby | Summer jewel: a bright red ruby with a sunburst sparkle. |
| item-amberleaf | Autumn jewel: a golden amber gem with a leaf inside. |
| item-frost-sapphire | Winter jewel: an icy blue sapphire. |
| stat-energy | A blue lightning bolt (the energy bar's icon). |
| stat-health | A green heart (the health bar's icon). |
| month-sprong | Spring: a pink five-petal blossom. |
| month-soomer | Summer: a simple sun with rays. |
| month-fumble | Autumn: an orange leaf. |
| month-winturr | Winter: a snowflake. |
| game-moon | A crescent moon (shown on the night screen). |
| person-gill | Gill McReel, fish buyer: a jolly old angler, white beard, yellow sou'wester hat, rosy nose, a fish peeking over his shoulder. Slightly fish-smelling. |
| person-rocky | Rocky McPebble, jewel buyer: an eccentric geologist, wild grey hair, round glasses, holding a magnifying glass and Gerald, his pet pebble (a small grey stone with a tiny smile). |

## Sheet 4: animations (new)

Short animations that play for about a second when the player fishes or mines. They must look
**different from the item icons**: these show the action, not the object.

| Name | What it shows |
| ---- | ------------- |
| anim-cast-1 | Fishing cast, frame 1: a rod held up and back, ready to cast (side view). |
| anim-cast-2 | Frame 2: the rod swinging forward. |
| anim-cast-3 | Frame 3: the rod forward, the line flying out in an arc. |
| anim-cast-4 | Frame 4: the bobber landing on water with a little splash ring. |
| anim-swing-1 | Mining swing, frame 1: a pickaxe raised high behind (side view), a rock to the right. |
| anim-swing-2 | Frame 2: the pickaxe coming down. |
| anim-swing-3 | Frame 3: the pickaxe hitting the rock, a flash of sparks. |
| anim-swing-4 | Frame 4: rock chips flying off, the pickaxe bouncing back a little. |

Keep the same viewpoint, size and position across the four frames of each animation, so they
play smoothly one after another.

## Sheet 5: scenes

Each place has **two frames** that are almost the same; frame 2 changes a few small things so the
scene gently moves when the two alternate (water glints shift, a fish shadow drifts, reeds sway,
steam rises, sparkles twinkle). If that's too hard, draw frame 1 only and copy it into frame 2.

| Names | What it shows |
| ----- | ------------- |
| puddlewick-pond-1, -2 | Spring pond seen from the bank: sky, far trees, grass, lily pads, pink petals, reeds, a small wooden dock. |
| sizzlewater-pond-1, -2 | Summer pond: big sun, bright turquoise water, sunny grass, the dock. |
| tumbleleaf-pond-1, -2 | Autumn pond: orange trees, leaves floating, golden grass, the dock. |
| shiverdeep-pond-1, -2 | Winter pond: frozen, snowy banks, a dark hole in the ice, falling snow, the dock. |
| sproutstone-tunnel-1, -2 | Inside a cave mouth with rails: tangled roots, flowering vines, sparkling pink crystals. |
| sizzlepeak-tunnel-1, -2 | A warm tunnel: glowing orange rocks, steaming cracks, shimmering red jewels. |
| crumblebrook-tunnel-1, -2 | A rustic cavern: fallen leaves, golden minerals, oversized mushrooms. |
| shiverrock-tunnel-1, -2 | A freezing cavern: icicles, frozen pools, brilliant blue crystals. |

Scenes are shown about 400 points wide and 380 tall on a phone (cropped a little at the sides on
narrow phones), so keep the important things in the middle 80%.

Scenes can also come back as a grid of tall panels, one per place (as the first delivery did):
`python3 frontend/scripts/import-scene-panels.py <image> <columns> <rows> <ids in reading order>`
cuts a 256 x 240 window from each and uses it for both frames.

## Bringing it back into the game

From the repo root, for each finished sheet:

```bash
python3 frontend/scripts/import-art-sheet.py 3-items-and-ui finished-sheet-3.png
python3 frontend/scripts/make-pixel-icons.py
```

The importer cuts each square, removes the magenta, and shrinks it to the game size (icons into
`frontend/art/pixel`, scenes into `frontend/public/scenes`). Squares left magenta are skipped.
The templates come from `python3 frontend/scripts/make-art-sheets.py` (layout in
`frontend/scripts/art_sheets.py`).
