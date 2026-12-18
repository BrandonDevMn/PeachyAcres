#!/usr/bin/env python3
"""Draws the fishing art, docs/specs/020-fishing.md and 021-seasonal-ponds.md: the Go fishing icon,
a menu icon per seasonal pond, the Trout and the four seasonal fish, the d10 and d6 dice (48 x 48
icons into art/pixel), and a two-frame scene per pond (128 x 120, into public/scenes). Hard
pixels, no anti-aliasing.

Run from the repo root:  python3 frontend/scripts/draw-fishing-art.py
then python3 frontend/scripts/make-pixel-icons.py. Hand-made art can replace any of them."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PIXEL = ROOT / "art" / "pixel"
SCENES = ROOT / "public" / "scenes"

INK = (52, 36, 28)


def ring(mask):
    d = np.zeros_like(mask)
    for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
        d |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return d & ~mask


def grid(w, h):
    return np.mgrid[0:h, 0:w]


def ellipse(w, h, cx, cy, rx, ry):
    yy, xx = grid(w, h)
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1


def poly(w, h, points):
    img = Image.new("1", (w, h))
    ImageDraw.Draw(img).polygon(points, fill=1)
    return np.array(img, bool)


def line(w, h, points, width=1):
    img = Image.new("1", (w, h))
    ImageDraw.Draw(img).line(points, fill=1, width=width)
    return np.array(img, bool)


def tile(fill_top, fill_bottom):
    """A rounded 48 x 48 tile like the other menu icons, with a soft two-band background."""
    rgba = np.zeros((48, 48, 4), np.uint8)
    yy, xx = grid(48, 48)
    r = 9
    inside = np.ones((48, 48), bool)
    for cx, cy in [(r, r), (47 - r, r), (r, 47 - r), (47 - r, 47 - r)]:
        corner = ((xx < r) if cx == r else (xx > 47 - r)) & ((yy < r) if cy == r else (yy > 47 - r))
        inside &= ~corner | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    rgba[inside & (yy < 30)] = (*fill_top, 255)
    rgba[inside & (yy >= 30)] = (*fill_bottom, 255)
    return rgba, inside


def trout_mask(w, h, cx, cy, length, flip=False):
    """A side-on trout: body, tail, fin. Returns (body, tail)."""
    body = ellipse(w, h, cx, cy, length * 0.36, length * 0.19)
    t = -1 if flip else 1
    # Dorsal fin on the back, a little behind the middle.
    fx = cx - t * length * 0.04
    body |= poly(w, h, [(fx - t * length * 0.1, cy - length * 0.15), (fx - t * length * 0.02, cy - length * 0.27),
                        (fx + t * length * 0.08, cy - length * 0.16)])
    tx = cx - t * length * 0.36
    tail = poly(w, h, [(tx + t * 2, cy), (tx - t * length * 0.16, cy - length * 0.14), (tx - t * length * 0.12, cy),
                       (tx - t * length * 0.16, cy + length * 0.14)])
    return body, tail


TROUT = {"back": (108, 134, 76), "belly": (226, 216, 190), "stripe": (226, 120, 132), "spots": (58, 70, 44),
         "tail": (96, 120, 70), "bars": None, "depth": 0.19}
FISH = {
    "item-trout": TROUT,
    # Sprong: a green bass with pink blossom spots.
    "item-bloom-bass": {"back": (86, 150, 92), "belly": (236, 232, 200), "stripe": None, "spots": (246, 150, 196),
                        "tail": (70, 128, 76), "bars": None, "depth": 0.22},
    # Soomer: a red-orange trout with a sunny belly.
    "item-sunburn-trout": {"back": (214, 84, 52), "belly": (252, 214, 110), "stripe": (250, 160, 70), "spots": (140, 40, 30),
                           "tail": (190, 70, 44), "bars": None, "depth": 0.19},
    # Fumble: an orange perch with dark pumpkin ribs.
    "item-pumpkin-perch": {"back": (232, 132, 40), "belly": (250, 206, 120), "stripe": None, "spots": None,
                           "tail": (200, 104, 30), "bars": (150, 74, 24), "depth": 0.24},
    # Winturr: a pale, round, flat flounder with frosty speckles.
    "item-frostbite-flounder": {"back": (150, 196, 228), "belly": (222, 240, 250), "stripe": None, "spots": (250, 252, 255),
                                "tail": (120, 170, 210), "bars": None, "depth": 0.31},
}


def paint_trout(rgba, w, h, cx, cy, length, flip=False, look=TROUT):
    """A side-on fish (trout shape by default) in a colour scheme from FISH."""
    yy, xx = grid(w, h)
    t = -1 if flip else 1
    body = ellipse(w, h, cx, cy, length * 0.36, length * look["depth"])
    fx = cx - t * length * 0.04
    body |= poly(w, h, [(fx - t * length * 0.1, cy - length * (look["depth"] - 0.04)), (fx - t * length * 0.02, cy - length * (look["depth"] + 0.08)),
                        (fx + t * length * 0.08, cy - length * (look["depth"] - 0.03))])
    tx = cx - t * length * 0.36
    tail = poly(w, h, [(tx + t * 2, cy), (tx - t * length * 0.16, cy - length * 0.14), (tx - t * length * 0.12, cy),
                       (tx - t * length * 0.16, cy + length * 0.14)])
    rgba[tail] = (*look["tail"], 255)
    rgba[body & (yy < cy - length * 0.04)] = (*look["back"], 255)
    rgba[body & (yy >= cy - length * 0.04)] = (*look["belly"], 255)
    if look["stripe"]:
        rgba[body & (np.abs(yy - (cy + length * 0.01)) <= max(1, length * 0.03))] = (*look["stripe"], 255)
    if look["bars"]:
        rgba[body & (np.abs(((xx - cx) % (length * 0.16)) - length * 0.08) < 1.0) & (yy < cy + length * 0.1)] = (*look["bars"], 255)
    if look["spots"]:
        rgba[body & (yy < cy - length * 0.03) & ((xx * 7 + yy * 3) % 11 == 0)] = (*look["spots"], 255)
    ex, ey = int(round(cx + t * length * 0.25)), int(round(cy - length * 0.06))
    if length >= 36:
        rgba[ey:ey + 2, ex:ex + 2] = (20, 20, 20, 255)
        rgba[ey, ex + (1 if t > 0 else 0)] = (250, 250, 250, 255)
    else:
        rgba[ey, ex] = (20, 20, 20, 255)
    rgba[ring(body | tail)] = (*INK, 255)


def save_icon(rgba, name):
    Image.fromarray(rgba, "RGBA").save(PIXEL / f"{name}.png")


def fish_items():
    for name, look in FISH.items():
        rgba = np.zeros((48, 48, 4), np.uint8)
        paint_trout(rgba, 48, 48, 26, 24, 44, look=look)
        save_icon(rgba, name)


def go_fishing():
    rgba, inside = tile((140, 200, 240), (64, 140, 205))
    yy, xx = grid(48, 48)
    # Ripples on the water.
    for y0, x0, x1 in [(34, 8, 16), (40, 28, 38), (37, 18, 24)]:
        rgba[y0, x0:x1] = (190, 225, 250, 255)
    # A trout jumping on the hook.
    paint_trout(rgba, 48, 48, 30, 31, 26, flip=True)
    # The rod: from bottom left up to top right; the line hangs to the fish.
    rod = line(48, 48, [(5, 44), (38, 7)], width=2)
    rgba[rod & inside] = (122, 74, 38, 255)
    rgba[line(48, 48, [(6, 44), (12, 37)], width=3) & inside] = (60, 40, 30, 255)  # handle
    fish_line = line(48, 48, [(38, 7), (40, 14), (40, 24)])
    rgba[fish_line] = (245, 245, 245, 255)
    rgba[ring(inside)] = (0, 0, 0, 0)
    save_icon(rgba, "menu-fishing")


SEASONS = {
    "puddlewick-pond": {"sky": (170, 214, 245), "sky2": (186, 224, 248), "trees": (82, 140, 78), "grass": (126, 188, 88),
                        "grass2": (104, 166, 72), "water": (64, 140, 202), "water2": (96, 168, 222), "bank": (74, 120, 60),
                        "extra": "blossoms"},
    "sizzlewater-pond": {"sky": (130, 196, 245), "sky2": (160, 212, 250), "trees": (70, 132, 60), "grass": (150, 196, 84),
                         "grass2": (196, 196, 96), "water": (40, 150, 196), "water2": (80, 186, 222), "bank": (120, 140, 60),
                         "extra": "sun"},
    "tumbleleaf-pond": {"sky": (196, 214, 230), "sky2": (214, 224, 234), "trees": (196, 104, 40), "grass": (170, 164, 84),
                        "grass2": (196, 140, 64), "water": (70, 120, 160), "water2": (100, 146, 180), "bank": (120, 96, 52),
                        "extra": "leaves"},
    "shiverdeep-pond": {"sky": (200, 216, 232), "sky2": (220, 230, 240), "trees": (92, 120, 120), "grass": (240, 246, 252),
                        "grass2": (214, 228, 242), "water": (180, 214, 236), "water2": (206, 230, 246), "bank": (150, 176, 200),
                        "extra": "ice"},
}


def pond_icon(pond):
    c = SEASONS[pond]
    rgba, inside = tile(c["grass"], c["grass2"])
    yy, xx = grid(48, 48)
    water = ellipse(48, 48, 24, 28, 18, 11)
    rgba[water] = (*c["water"], 255)
    rgba[water & (yy < 23)] = (*c["water2"], 255)
    rgba[ring(water)] = (*c["bank"], 255)
    if c["extra"] == "ice":
        hole = ellipse(48, 48, 24, 29, 6, 3.5)
        rgba[hole] = (40, 80, 130, 255)
        rgba[ring(hole)] = (250, 252, 255, 255)
        for y, x in [(8, 10), (12, 36), (40, 8), (42, 40), (6, 26)]:
            rgba[y, x] = (180, 200, 220, 255)
    else:
        for y0, x0, x1 in [(27, 14, 20), (31, 26, 34)]:
            rgba[y0, x0:x1] = (200, 230, 250, 255)
        for x, top in [(7, 12), (9, 9), (11, 13)]:
            rgba[top:27, x] = (60, 110, 45, 255) if c["extra"] != "leaves" else (150, 110, 50, 255)
            rgba[top:top + 3, x] = (128, 84, 46, 255)
    if c["extra"] == "blossoms":
        lily = ellipse(48, 48, 32, 25, 3.5, 2.2)
        rgba[lily] = (70, 150, 60, 255)
        for y, x in [(24, 33), (8, 30), (10, 38), (14, 34)]:
            rgba[y, x] = (250, 170, 210, 255)
    if c["extra"] == "sun":
        sun = ellipse(48, 48, 37, 10, 5, 5)
        rgba[sun] = (252, 214, 70, 255)
        rgba[ring(sun) & inside] = (240, 160, 40, 255)
    if c["extra"] == "leaves":
        for y, x in [(26, 30), (30, 18), (9, 32), (13, 38), (6, 22)]:
            rgba[y:y + 2, x:x + 2] = (220, 110, 30, 255)
    rgba[ring(inside)] = (0, 0, 0, 0)
    save_icon(rgba, f"menu-{pond}")


def d6():
    """A die seen a little from above: the top face and the front face, five pips in front."""
    rgba = np.zeros((48, 48, 4), np.uint8)
    top = poly(48, 48, [(8, 12), (20, 4), (44, 4), (32, 12)])
    side = poly(48, 48, [(32, 12), (44, 4), (44, 32), (32, 42)])
    front = poly(48, 48, [(4, 12), (32, 12), (32, 44), (4, 44)])
    rgba[top] = (252, 248, 238, 255)
    rgba[side] = (206, 190, 166, 255)
    rgba[front] = (238, 228, 210, 255)
    for cx, cy in [(10, 18), (26, 18), (18, 28), (10, 38), (26, 38)]:
        rgba[cy - 2:cy + 2, cx - 2:cx + 2] = (198, 84, 45, 255)
    for y, x in [(7, 30), (9, 25)]:
        rgba[y, x:x + 3] = (198, 84, 45, 255)
    die = top | side | front
    rgba[line(48, 48, [(32, 12), (32, 44)]) & die] = (150, 120, 96, 255)
    rgba[line(48, 48, [(4, 12), (32, 12), (44, 4)]) & die] = (150, 120, 96, 255)
    rgba[ring(die)] = (*INK, 255)
    save_icon(rgba, "game-d6")


def d10():
    rgba = np.zeros((48, 48, 4), np.uint8)
    top, left, right, bottom, mid_l, mid_r = (24, 2), (4, 22), (44, 22), (24, 46), (13, 27), (35, 27)
    face_top = poly(48, 48, [top, mid_l, (24, 31), mid_r])
    face_left = poly(48, 48, [top, left, (6, 26), mid_l])
    face_right = poly(48, 48, [top, mid_r, (42, 26), right])
    face_bl = poly(48, 48, [left, (6, 26), bottom, mid_l]) | poly(48, 48, [mid_l, (24, 31), bottom])
    face_br = poly(48, 48, [right, (42, 26), bottom, mid_r]) | poly(48, 48, [mid_r, (24, 31), bottom])
    rgba[face_bl] = (214, 196, 170, 255)
    rgba[face_br] = (190, 168, 140, 255)
    rgba[face_left] = (240, 230, 212, 255)
    rgba[face_right] = (226, 212, 190, 255)
    rgba[face_top] = (252, 248, 238, 255)
    die = face_top | face_left | face_right | face_bl | face_br
    edges = line(48, 48, [top, mid_l, (24, 31), mid_r, top]) | line(48, 48, [mid_l, bottom]) | line(48, 48, [mid_r, bottom]) | line(48, 48, [(24, 31), bottom])
    rgba[edges & die] = (150, 120, 96, 255)
    # A "7" on the top face, 3 x 5 pixels per stroke, in peach.
    for y, x in [(15, 21), (15, 22), (15, 23), (15, 24), (15, 25), (16, 25), (17, 24), (18, 24), (19, 23), (20, 23), (21, 23)]:
        rgba[y, x] = (198, 84, 45, 255)
    rgba[ring(die)] = (*INK, 255)
    save_icon(rgba, "game-d10")


def pond_scene(pond):
    """128 x 120, nearly square to fill the phone's pond box without cropping: sky, far trees,
    grass bank, the pond with lily pads and reeds, a little dock. Frame 2 moves the water glints,
    the fish shadow and the reeds, for a gentle ripple."""
    c = SEASONS[pond]
    w, h = 128, 120
    SCENES.mkdir(parents=True, exist_ok=True)
    yy, xx = grid(w, h)
    for frame in (1, 2):
        rgba = np.zeros((h, w, 4), np.uint8)
        rgba[:] = (255, 255, 255, 255)
        rgba[yy < 40] = (*c["sky"], 255)                          # sky
        rgba[(yy >= 24) & (yy < 40)] = (*c["sky2"], 255)
        cloud = ellipse(w, h, 30, 12, 11, 3.5) | ellipse(w, h, 37, 10, 6, 3) | ellipse(w, h, 96, 18, 9, 3)
        rgba[cloud] = (250, 252, 255, 255)
        hills = (yy >= 32 + 3 * np.sin(xx / 11.0)) & (yy < 44)
        rgba[hills] = (*c["trees"], 255)                               # far trees
        rgba[yy >= 42] = (*c["grass"], 255)                           # grass
        rgba[(yy >= 42) & ((xx * 5 + yy * 3) % 17 == 0)] = (*c["grass2"], 255)
        water = ellipse(w, h, 64, 82, 56, 28)
        rgba[water] = (*c["water"], 255)
        rgba[water & (yy < 66)] = (*c["water2"], 255)                   # sky reflected near the far bank
        rgba[ring(water)] = (*c["bank"], 255)
        shift = 0 if frame == 1 else 3
        for y0, x0, n in [(70, 28, 7), (77, 74, 8), (86, 44, 6), (93, 84, 5), (82, 18, 4), (73, 96, 5), (99, 56, 6)]:
            xs = slice(x0 + shift, x0 + shift + n)
            rgba[y0, xs] = np.where(water[y0, xs, None], (210, 236, 252, 255), rgba[y0, xs])
        fx = 56 if frame == 1 else 59
        shadow = ellipse(w, h, fx, 88, 7, 2) | poly(w, h, [(fx - 7, 88), (fx - 11, 85), (fx - 11, 91)])
        rgba[shadow & water] = (48, 112, 170, 255)
        frozen = c["extra"] == "ice"
        for cx, cy, r in ([] if frozen else [(92, 86, 5), (99, 92, 4), (26, 92, 4)]):
            pad = ellipse(w, h, cx, cy, r, r * 0.55)
            rgba[pad] = (70, 150, 62, 255)
            rgba[ring(pad) & water] = (44, 100, 44, 255)
        if not frozen:
            rgba[85, 92] = (250, 196, 216, 255)
            rgba[84, 92] = (250, 230, 120, 255)
        for x, top in ([] if frozen else [(10, 58), (13, 54), (16, 59), (112, 56), (115, 52)]):
            sway = 1 if frame == 2 else 0
            for y in range(top, 74):
                rgba[y, x + (sway if y < top + 4 else 0)] = (62, 112, 48, 255)
            rgba[top:top + 4, x + sway] = (130, 86, 48, 255)
        dock = (xx >= 96) & (xx <= 118) & (yy >= 102) & (yy <= 106)
        rgba[dock] = (150, 102, 60, 255)
        rgba[dock & (xx % 4 == 0)] = (112, 74, 42, 255)
        for px in (98, 116):
            rgba[107:114, px] = (98, 64, 38, 255)
        rgba[ring(dock)] = (*INK, 255)
        extra = c["extra"]
        if extra == "blossoms":  # pink petals drifting on the grass and the water
            for y, x in [(50, 20), (55, 100), (62, 40), (75, 60), (90, 30), (110, 70), (48, 70), (96, 108)]:
                rgba[y + (frame - 1), x] = (250, 170, 210, 255)
        if extra == "sun":  # a big sun in the sky
            sun = ellipse(w, h, 104, 14, 9, 9)
            rgba[sun] = (252, 214, 70, 255)
            rgba[ring(sun)] = (240, 160, 40, 255)
        if extra == "leaves":  # orange leaves floating and falling
            for y, x in [(70, 50), (78, 90), (92, 70), (60, 30), (100, 40), (50, 100), (46, 60)]:
                rgba[y + (frame - 1):y + 2 + (frame - 1), x:x + 2] = (220, 110, 30, 255)
        if extra == "ice":  # a frozen pond with a dark hole, and snowflakes in the air
            hole = ellipse(w, h, 60, 86, 13, 6)
            rgba[hole] = (40, 80, 130, 255)
            rgba[ring(hole)] = (250, 252, 255, 255)
            for y, x in [(6, 20), (14, 60), (8, 100), (22, 40), (30, 116), (18, 84)]:
                rgba[y + 2 * (frame - 1), x] = (255, 255, 255, 255)
        img = Image.fromarray(rgba, "RGBA").convert("RGB")
        img.quantize(colors=32, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(SCENES / f"{pond}-{frame}.png")


if __name__ == "__main__":
    fish_items()
    go_fishing()
    d10()
    d6()
    for pond in SEASONS:
        pond_icon(pond)
        pond_scene(pond)
