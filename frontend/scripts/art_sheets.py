"""The art sheets for outside artists, docs/art/brief.md. Shared by make-art-sheets.py (writes the
templates and reference sheets) and import-art-sheet.py (slices a finished sheet back into the
game). Each sheet is a grid of cells; each cell is the picture's square plus a label band under it.
"""

SCALE = 4          # icons are drawn 4x on the sheets: a 48 x 48 icon is a 192 x 192 square
SCENE_SIZE = (256, 240)   # scenes since 2026-12-18 (were 128 x 120)
SCENE_COLORS = 64         # painted scenes need more shades than icons
SCENE_CELL = (384, 360)   # a scene's square on the sheet: 1.5x
LABEL = 32         # label band under each cell, in sheet pixels
GUTTER = 16        # space between cells and around the edge

CHARACTERS = ["robot", "farmer", "knight", "witch", "wizard", "vampire", "ghost", "fairy", "archer", "pirate",
              "viking", "soldier", "plague-doctor", "mushroom", "fox", "dryad", "frog", "beekeeper", "cactus",
              "rogue", "lilac"]
PONDS = ["puddlewick-pond", "sizzlewater-pond", "tumbleleaf-pond", "shiverdeep-pond"]
TUNNELS = ["sproutstone-tunnel", "sizzlepeak-tunnel", "crumblebrook-tunnel", "shiverrock-tunnel"]

SHEETS = [
    {
        "name": "1-places",
        "kind": "icon",
        "columns": 6,
        "ids": ["menu-crossroads", "menu-peachyville", "menu-your-page", "menu-inventory", "menu-profile",
                "menu-settings", "menu-fishing", "menu-mining", "menu-sleep",
                *[f"menu-{p}" for p in PONDS], *[f"menu-{t}" for t in TUNNELS],
                "farm-cottage", "farm-tech-dome", "farm-swamp-hut", "farm-desert-oasis"],
    },
    {"name": "2-characters", "kind": "icon", "columns": 6, "ids": [f"character-{c}" for c in CHARACTERS]},
    {
        "name": "3-items-and-ui",
        "kind": "icon",
        "columns": 6,
        "ids": ["item-gold", "item-fishing-pole", "item-pickaxe", "item-trout", "item-bloom-bass", "item-sunburn-trout",
                "item-pumpkin-perch", "item-frostbite-flounder", "item-stone", "item-bloomstone", "item-sunburst-ruby",
                "item-amberleaf", "item-frost-sapphire", "stat-energy", "stat-health", "month-sprong", "month-soomer",
                "month-fumble", "month-winturr", "game-moon", "person-gill", "person-rocky"],
    },
    {
        "name": "4-animations",
        "kind": "icon",
        "columns": 4,
        "ids": ["anim-cast-1", "anim-cast-2", "anim-cast-3", "anim-cast-4",
                "anim-swing-1", "anim-swing-2", "anim-swing-3", "anim-swing-4"],
    },
    {
        # Specs 029 and 030, requested 2026-12-18.
        "name": "6-farming",
        "kind": "icon",
        "columns": 6,
        "ids": ["item-watering-can", "item-strawberry-seeds", "item-peach-seeds", "item-pumpkin-seeds",
                "item-strawberry", "item-peach", "item-pumpkin", "field-soil", "field-sprout",
                "field-strawberry-plant", "field-peach-plant", "field-pumpkin-plant", "field-strawberry-ripe",
                "field-peach-ripe", "field-pumpkin-ripe", "person-petunia"],
    },
    {
        "name": "5-scenes",
        "kind": "scene",
        "columns": 4,
        "ids": [f"{p}-{f}" for p in (*PONDS, *TUNNELS) for f in (1, 2)],
    },
]


def cell_size(sheet):
    """(width, height) of one cell's picture square on the sheet."""
    return SCENE_CELL if sheet["kind"] == "scene" else (48 * SCALE, 48 * SCALE)


def native_size(sheet):
    return SCENE_SIZE if sheet["kind"] == "scene" else (48, 48)


def layout(sheet):
    """The sheet's size and each id's square: {id: (x, y, w, h)}."""
    w, h = cell_size(sheet)
    cols = sheet["columns"]
    rows = (len(sheet["ids"]) + cols - 1) // cols
    width = GUTTER + cols * (w + GUTTER)
    height = GUTTER + rows * (h + LABEL + GUTTER)
    boxes = {}
    for i, icon_id in enumerate(sheet["ids"]):
        r, c = divmod(i, cols)
        boxes[icon_id] = (GUTTER + c * (w + GUTTER), GUTTER + r * (h + LABEL + GUTTER), w, h)
    return (width, height), boxes
