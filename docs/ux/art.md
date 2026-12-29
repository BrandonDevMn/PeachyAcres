# Art

Rule prefix: `ART` · Code: `frontend/src/icons.ts`, `frontend/art/pixel/`, `frontend/scripts/`

Every picture in the game is the user's. Claude never draws or generates images: it writes a
request, the user gets the art made and sends a zip, and Claude imports it.

## Folders

| Folder | What's there |
| ------ | ------------ |
| `frontend/art/pixel/<id>.png` | 48 × 48 source art, one file per icon id |
| `frontend/public/icons/` | What the game serves, written by `make-pixel-icons.py` |
| `frontend/art/banners/<id>.png` | Source art for the You section's, the farm's, the town's and the Miscellaneous pages' location banners (3:1); the town's are `town-<person>` |
| `frontend/public/farm/`, `public/town/` | The banners the game serves, written by `make-banners.py` |
| `frontend/art/farm-menu-source.png` | The launcher button's four tiles; `make-banners.py` writes `public/farm/farm-menu.webp`, larger than an icon so it stays sharp |
| `frontend/art/games/<id>.png` | The casino games' own pictures (a backdrop), any size; copied as they are to `frontend/public/games/` and listed in `GAME_PICTURES` |
| `frontend/art/mini-games/<id>.png` | The mini games' backgrounds, rock and, on magenta, everything else; `make-mini-games.py` writes `public/games/mini/`, listed in `MINI_PICTURES` |
| `frontend/art/golf/<id>.png` | Golf's four grounds, balls and course pieces on magenta (green for blue and purple ones); `make-golf.py` writes `public/games/golf/`, listed in `GOLF_PICTURES`, and traces the hazards' edges into `src/golf/shapes.ts` (GOLF-12) |
| `frontend/art/chess/`, `carrom/`, `poker/` | The three table games' pieces, boards and chips, on magenta (green for the blue and purple chips), and the wooden table behind them; `make-table-games.py` writes `public/games/`, listed in `CHESS_PICTURES`, `CARROM_PICTURES` and `POKER_PICTURES` |
| `frontend/art/cart/<id>.png` | Peachy Cart's eight carts, a sheet of six angles each on magenta (green for blueberry, plum and blackberry), the tree, sky, grass, dirt and its icon; `make-peachy-cart.py` writes `public/games/cart/`, listed in `CART_PICTURES`. Every cart sits at the same place on its sheet, so a new one needs `cart-peach.png` as its reference |
| `frontend/art/dash/<id>.png` | Peachy Dash's eight runners, a sheet of six poses each on magenta (green for blueberry, plum, blackberry and the crow), its dangers, ground, hills and icon; `make-peachy-dash.py` writes `public/games/dash/` at the size they're drawn, listed in `DASH_PICTURES` |
| `frontend/art/snakes/<id>.png` | Garden Snakes' eight snakes, a sheet of six pieces each on magenta (green for blue, purple and pink), soil, a hedge and its corner, and the thumb controls' ring, knob and button; `make-garden-snakes.py` writes `public/games/snakes/` and `controls/`, listed in `SNAKE_PICTURES` and `CONTROL_PICTURES`. Every snake sits at the same place on its sheet, so a new one needs `snake-red.png` as its reference |
| `frontend/art/train/<id>.png` | Mexican Train's nine engines, all at the same place on their picture, on magenta (green for blueberry, plum and blackberry), a blank domino, its back, the station, two signals and its icon; `make-mexican-train.py` writes `public/games/train/`, listed in `TRAIN_PICTURES` |
| `frontend/art/aquarium/<id>.png` | The aquarium's tank, its full-screen one and the bubble; `make-aquarium.py` writes `public/aquarium/`, listed in `AQUARIUM_PICTURES` |
| `frontend/art/avatar/farmer.png`, `clothes/`, `people/` | The avatar and everyone in town in its pose, on magenta, in plain colors so code can take them apart; `make-avatar.py` writes `public/avatar/<slot>/` ([avatar.md](avatar.md)) |
| `frontend/art/avatar/headwear/`, `extras/` | Hats, masks, glasses and the scarf, on magenta; `make-headwear.py` fits them. Then `make-wear-icons.ts` writes every wardrobe button's picture |
| `frontend/art/avatar/stages/<skill>.png` | The empty pond, mine and woods; `make-stages.py` writes `public/avatar/stages/`, listed in `STAGE_PICTURES`; they're those pages' banners |
| `frontend/art/bonfire/<id>.png` | The bonfire's clearing, its full-screen one and four flames on black in one picture; `make-bonfire.py` writes `public/bonfire/`, listed in `BONFIRE_PICTURES` |
| `frontend/art/dice/<id>.png` | The Dice page's eight dice on one sheet, and the parchment, both on magenta; `make-dice.py` writes `public/dice/`, listed as `diePicture` and `PARCHMENT_PICTURE` |
| `frontend/art/solitaire/<id>.png` | Solitaire's table (only its felt is shown), and one sheet with the lantern, the cat and three buttons, on magenta; `make-solitaire.py` writes `public/solitaire/`, listed in `SOLITAIRE_PICTURES` |
| `frontend/art/cards/<id>.png` | The playing cards: four suits in black on white, aces and face cards on magenta, the back; `make-cards.py` writes `public/cards/`, listed in `CARD_PICTURES` |
| `docs/art/brief.md` | The brief for an artist: sheet sizes, style, colours (send it with requests) |
| `docs/art/sheets/` | Template and current sheets for each art batch |
| `docs/art/reference/` | Reference pictures from earlier requests (style, comparisons) |

## Asking for art

1. Write the request as **one copy-paste block**: each picture's id, size (48 × 48 for icons and
   items, 256 × 240 for scenes), what it shows, at most 32 colours, dark brown outline (#34241C),
   magenta (#FF00FF) background for objects, a full square for places and scenes.
2. For an image generator, send a **style reference** made from the game's own art with the request, and ask for one large
   picture at a time, painted, not drawn with code. Say that each is a different picture, and ask for a zip with named files (2026-12-23). Asking for tiny sizes, few colours or a zip gets flat, simple shapes (seen
   2026-12-23).
3. A new fish is a side view facing right, like the others: the aquarium flips it to swim left (AQUAUI-3). Purple and pink ones
   go on bright green (#00FF00), or the magenta takes holes out of them. Say one picture each, never a sheet cut up: that cut off faces and tails.
4. Fire, and anything else that glows, goes on pure black, not magenta: its brightness becomes how solid it is, with no pink rim.
5. Until the art arrives, show what exists (item icons, plain tiles). Never fill the gap with
   drawn art.

## Importing a zip

One sheet with everything on it works for icons (cut out, 48 × 48), never for banners: they need their own full-size picture.
Icons side by side on magenta: `import-icon-sheet.py` cuts them, holes too, and keeps their colors.

1. Unzip into its own new folder under `/home/claude/incoming/` (it's untrusted data). Look at
   every picture: make a contact sheet and Read it.
2. Copy into `frontend/art/pixel/<id>.png`. For magenta backgrounds, flood-fill the magenta from
   the edges (keeps purple inside a picture, like ribbons); remove enclosed magenta by hand
   (a pail's handle).
3. `python3 frontend/scripts/make-pixel-icons.py` writes `public/icons/`. Add the ids to
   `frontend/src/icons.ts` and bump the count in `frontend/tests/pixel-icons.test.ts`
   (`ALL_ICONS` must match `public/icons` exactly).
4. One large picture: `import-big-picture.py` makes a scene or an icon of it, at game size.
5. Whole sheets: add the sheet to `frontend/scripts/art_sheets.py`, regenerate templates with
   `make-art-sheets.py`, import with `import-art-sheet.py`. Scenes and panels split by gutters:
   `import-scene-panels.py` or `import-panel-art.py`.
   Painted poses or items on magenta, any size: `import-pose-sheets.py` cuts them, one scale for all of a monster's poses. Look
   for leftover pink in a glow or smoke: it can't tell those from the background.
   Fish, one to a picture: `import-fish.py` does a whole folder, with dark outlines.
6. If the user sent a CHARACTER.md, its lines go verbatim into the code file the design doc names.

Scenes are 256 × 240 (one frame each, up to 64 colours); when an artist sends tall panels,
`import-scene-panels.py` cuts a 256 × 240 window from each.

- **ART-1** Location banners are served as WebP, 1320 pixels wide and under 200 KB each. Never put
  source art in `public/`: save it in `frontend/art/banners/`, run
  `python3 frontend/scripts/make-banners.py`, and add the id to `FARM_BANNERS` or `TOWN_BANNERS` in `icons.ts`.
  *Why:* the originals are about 2 MB each, slow enough to appear a second after their page.
- **ART-3** The farms around the game (SHELL-23) are 16:9, one a season, served as WebP under 500 KB each. The
  source art is `frontend/art/backdrops/<season>.png`; `make-backdrops.py` writes `public/backdrops/`, listed in `BACKDROPS`.
  Their middle quarter is behind the game, so it holds nothing worth seeing.
- **ART-2** Every PNG in `frontend/public/` is whole: all its chunks are there with the right
  checksums.
  *Why:* a cut-off file shows its first rows with no error. The miner's sheet lost its last two rows
  that way, so the miner vanished after every swing.
- `public/activity/` and `public/scenes/` aren't shown now (ACT-1 has stages); the user hasn't said to delete them. `public/activity/<skill>-sprites.png` are 800 × 800: 4 poses across, and one row each for standing,
  working, a find and a miss. The miner's find and miss rows repeat the standing pose.

The `draw-*.py` scripts are history from before this rule: don't run them to make new art.

## Ideas / not now

- None yet.
