#!/usr/bin/env python3
"""Draws the mining art, an old spec (see git history): the Pickaxe, Stone and the four jewels (items),
the Go mining icon, a menu icon per tunnel (48 x 48 into art/pixel), and a two-frame scene per
tunnel (128 x 120 into public/scenes), drawn from the user's tunnel descriptions.

Run from the repo root:  python3 frontend/scripts/draw-mining-art.py
then python3 frontend/scripts/make-pixel-icons.py. Hand-made art can replace any of them."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PIXEL = ROOT / "art" / "pixel"
SCENES = ROOT / "public" / "scenes"
INK = (52, 36, 28)


def grid(w, h):
    return np.mgrid[0:h, 0:w]


def ring(mask):
    p = np.pad(mask, 1)
    return (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~mask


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


def tile(top, bottom):
    yy, xx = grid(48, 48)
    r = 9
    inside = np.ones((48, 48), bool)
    for cx, cy in [(r, r), (47 - r, r), (r, 47 - r), (47 - r, 47 - r)]:
        corner = ((xx < r) if cx == r else (xx > 47 - r)) & ((yy < r) if cy == r else (yy > 47 - r))
        inside &= ~corner | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    rgba = np.zeros((48, 48, 4), np.uint8)
    rgba[inside & (yy < 30)] = (*top, 255)
    rgba[inside & (yy >= 30)] = (*bottom, 255)
    return rgba, inside


def save(rgba, name):
    Image.fromarray(rgba, "RGBA").save(PIXEL / f"{name}.png")


def paint_pickaxe(rgba, w, h, ox=0, oy=0, scale=1.0):
    """A pickaxe: wooden handle from bottom left, iron head across the top right."""
    s = scale
    handle = line(w, h, [(ox + 8 * s, oy + 42 * s), (ox + 32 * s, oy + 14 * s)], width=max(2, int(4 * s)))
    head = poly(w, h, [(ox + 14 * s, oy + 6 * s), (ox + 26 * s, oy + 8 * s), (ox + 38 * s, oy + 16 * s), (ox + 44 * s, oy + 28 * s),
                       (ox + 36 * s, oy + 22 * s), (ox + 28 * s, oy + 17 * s), (ox + 20 * s, oy + 13 * s), (ox + 10 * s, oy + 12 * s)])
    rgba[handle] = (150, 100, 56, 255)
    rgba[head] = (176, 184, 196, 255)
    yy, xx = grid(w, h)
    rgba[head & (yy < oy + 13 * s)] = (220, 226, 234, 255)
    rgba[ring(handle | head)] = (*INK, 255)


def pickaxe():
    rgba = np.zeros((48, 48, 4), np.uint8)
    paint_pickaxe(rgba, 48, 48)
    save(rgba, "item-pickaxe")


def stone():
    rgba = np.zeros((48, 48, 4), np.uint8)
    rock = poly(48, 48, [(8, 30), (12, 16), (24, 9), (37, 13), (42, 26), (38, 38), (22, 41), (11, 38)])
    yy, xx = grid(48, 48)
    rgba[rock] = (140, 138, 132, 255)
    rgba[rock & (xx + yy < 40)] = (176, 174, 168, 255)
    rgba[rock & (xx + yy > 62)] = (110, 108, 104, 255)
    for y, x in [(20, 24), (28, 18), (30, 32), (24, 34)]:
        rgba[y, x:x + 2] = (96, 94, 90, 255)
    rgba[ring(rock)] = (*INK, 255)
    save(rgba, "item-stone")


JEWELS = {
    "bloomstone": ((255, 196, 228), (238, 120, 188), (176, 60, 130)),
    "sunburst-ruby": ((255, 170, 150), (222, 50, 60), (150, 20, 40)),
    "amberleaf": ((255, 224, 140), (236, 160, 40), (170, 96, 20)),
    "frost-sapphire": ((190, 230, 255), (70, 140, 230), (30, 70, 160)),
}


def jewel(name, light, mid, dark):
    """A cut gem: a table on top, crown facets, a pointed pavilion below, a sparkle."""
    rgba = np.zeros((48, 48, 4), np.uint8)
    crown = poly(48, 48, [(6, 18), (14, 8), (34, 8), (42, 18)])
    pavilion = poly(48, 48, [(6, 18), (42, 18), (24, 44)])
    rgba[pavilion] = (*mid, 255)
    rgba[poly(48, 48, [(24, 18), (42, 18), (24, 44)])] = (*dark, 255)
    rgba[crown] = (*mid, 255)
    rgba[poly(48, 48, [(16, 8), (32, 8), (28, 18), (20, 18)])] = (*light, 255)
    gem = crown | pavilion
    facets = line(48, 48, [(6, 18), (42, 18)]) | line(48, 48, [(20, 18), (24, 44)]) | line(48, 48, [(28, 18), (24, 44)]) \
        | line(48, 48, [(16, 8), (20, 18)]) | line(48, 48, [(32, 8), (28, 18)])
    rgba[facets & gem] = (*dark, 255)
    for y, x in [(10, 19), (11, 20), (12, 19), (11, 18)]:
        rgba[y, x] = (255, 255, 255, 255)
    rgba[ring(gem)] = (*INK, 255)
    save(rgba, f"item-{name}")


TUNNELS = {
    # The user's descriptions, as palettes and props.
    "sproutstone-tunnel": {"rock": (112, 98, 90), "rock2": (88, 76, 70), "floor": (96, 120, 70), "glow": (250, 160, 210),
                           "props": "vines"},
    "sizzlepeak-tunnel": {"rock": (130, 84, 64), "rock2": (100, 60, 46), "floor": (120, 72, 48), "glow": (250, 150, 50),
                          "props": "steam"},
    "crumblebrook-tunnel": {"rock": (120, 100, 74), "rock2": (94, 76, 56), "floor": (150, 110, 56), "glow": (240, 196, 70),
                            "props": "mushrooms"},
    "shiverrock-tunnel": {"rock": (120, 140, 160), "rock2": (92, 110, 132), "floor": (200, 222, 240), "glow": (110, 190, 255),
                          "props": "icicles"},
}


def go_mining():
    rgba, inside = tile((110, 98, 92), (84, 74, 70))
    yy, xx = grid(48, 48)
    rock = ellipse(48, 48, 22, 36, 18, 10) & inside
    rgba[rock] = (140, 130, 122, 255)
    rgba[ring(rock) & inside] = (60, 50, 46, 255)
    for y, x in [(33, 14), (36, 26), (31, 30)]:
        rgba[y:y + 2, x:x + 2] = (250, 200, 80, 255)
    paint_pickaxe(rgba, 48, 48, ox=6, oy=-2, scale=0.85)
    rgba[~inside] = (0, 0, 0, 0)
    save(rgba, "menu-mining")


def tunnel_mouth(w, h, cx, top, half, bottom):
    """An arched opening: a half-ellipse on top of a box."""
    yy, xx = grid(w, h)
    arch = (((xx - cx) / half) ** 2 + ((yy - (top + half)) / half) ** 2 <= 1) & (yy <= top + half)
    box = (np.abs(xx - cx) <= half) & (yy > top + half) & (yy <= bottom)
    return arch | box


def add_props(rgba, w, h, c, frame, big):
    yy, xx = grid(w, h)
    k = c["props"]
    s = 1 if not big else 2.6
    if k == "vines":
        for x0 in ([6, 40] if not big else [10, 24, 100, 116]):
            for y in range(int(2 * s), int(30 * s)):
                x = int(x0 + 2 * np.sin(y / 4 + frame))
                if 0 <= x < w and y < h:
                    rgba[y, x] = (70, 140, 60, 255)
                    if y % 7 == 0:
                        rgba[y, min(w - 1, x + 1)] = (250, 170, 210, 255)
    if k == "steam":
        for x0 in ([14, 32] if not big else [30, 64, 96]):
            for i in range(6):
                y = int((26 - i * 4 - frame * 2) * s) % h
                rgba[max(0, y - 1):y + 1, x0 + (i % 2):x0 + 3 + (i % 2)] = (236, 230, 226, 255)
    if k == "mushrooms":
        for cx, cy, r in ([(10, 40, 5), (38, 42, 4)] if not big else [(18, 104, 12), (110, 106, 10), (96, 100, 6)]):
            cap = ellipse(w, h, cx, cy - r * 0.6, r, r * 0.6) & (yy <= cy - r * 0.4)
            stem = (np.abs(xx - cx) <= max(1, r * 0.3)) & (yy > cy - r * 0.6) & (yy <= cy + r * 0.4)
            rgba[stem] = (240, 228, 200, 255)
            rgba[cap] = (210, 80, 50, 255)
            rgba[cap & ((xx + yy) % 5 == 0)] = (250, 240, 220, 255)
            rgba[ring(cap | stem)] = (*INK, 255)
        for y, x in ([(44, 20), (46, 30)] if not big else [(112, 40), (114, 70), (110, 86), (116, 56)]):
            rgba[y:y + 2, x:x + 3] = (220, 110, 30, 255)
    if k == "icicles":
        for x0 in ([8, 14, 34, 40] if not big else [12, 22, 34, 92, 104, 116]):
            length = int((6 + (x0 % 5)) * s)
            for y in range(int(2 * s), int(2 * s) + length):
                width = max(0, (int(2 * s) + length - y) // int(3 * s))
                rgba[y, max(0, x0 - width):x0 + width + 1] = (220, 240, 255, 255)
        if big:
            pool = ellipse(w, h, 64, 108, 24, 5)
            rgba[pool] = (150, 210, 240, 255)
            rgba[ring(pool)] = (240, 250, 255, 255)


def crystals(rgba, w, h, c, spots, frame):
    for i, (x, y, size) in enumerate(spots):
        shard = poly(w, h, [(x, y - size), (x + size * 0.6, y), (x, y + size * 0.5), (x - size * 0.6, y)])
        rgba[shard] = (*c["glow"], 255)
        rgba[ring(shard)] = (*INK, 255)
        if (i + frame) % 2 == 0:
            rgba[int(y - size * 0.4), int(x)] = (255, 255, 255, 255)


def tunnel_icon(tid):
    c = TUNNELS[tid]
    rgba, inside = tile(c["rock"], c["rock2"])
    yy, xx = grid(48, 48)
    rgba[inside & (yy >= 36)] = (*c["floor"], 255)
    mouth = tunnel_mouth(48, 48, 24, 12, 10, 38)
    rgba[mouth] = (28, 22, 26, 255)
    rgba[ring(mouth) & inside] = (*INK, 255)
    crystals(rgba, 48, 48, c, [(10, 30, 4), (38, 32, 4)], 0)
    add_props(rgba, 48, 48, c, 0, big=False)
    rgba[~inside] = (0, 0, 0, 0)
    save(rgba, f"menu-{tid}")


def tunnel_scene(tid):
    c = TUNNELS[tid]
    w, h = 128, 120
    SCENES.mkdir(parents=True, exist_ok=True)
    yy, xx = grid(w, h)
    for frame in (1, 2):
        rgba = np.zeros((h, w, 4), np.uint8)
        rgba[:] = (*c["rock"], 255)
        rgba[((xx * 3 + yy * 7) % 23 == 0)] = (*c["rock2"], 255)
        rgba[((xx * 5 + yy * 2) % 31 == 0)] = (*c["rock2"], 255)
        rgba[yy >= 96] = (*c["floor"], 255)
        mouth = tunnel_mouth(w, h, 64, 26, 30, 100)
        rgba[mouth] = (24, 18, 22, 255)
        rgba[mouth & (yy > 70)] = (36, 28, 30, 255)
        rgba[ring(mouth)] = (*INK, 255)
        # Rails running into the dark.
        for x0, x1 in [(50, 58), (78, 70)]:
            rgba[line(w, h, [(x0, 119), (x1, 72)])] = (150, 140, 130, 255)
        for y in range(76, 120, 8):
            t = (y - 72) / 47
            rgba[y, int(58 - 8 * t):int(70 + 8 * t)] = (110, 76, 46, 255)
        crystals(rgba, w, h, c, [(16, 70, 8), (110, 64, 9), (28, 90, 6), (100, 88, 6), (64, 16, 6)], frame)
        add_props(rgba, w, h, c, frame, big=True)
        img = Image.fromarray(rgba, "RGBA").convert("RGB")
        img.quantize(colors=32, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(SCENES / f"{tid}-{frame}.png")


if __name__ == "__main__":
    pickaxe()
    stone()
    for name, (light, mid, dark) in JEWELS.items():
        jewel(name, light, mid, dark)
    go_mining()
    for tid in TUNNELS:
        tunnel_icon(tid)
        tunnel_scene(tid)
