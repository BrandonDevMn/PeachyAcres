#!/usr/bin/env python3
"""Draws the sleep art, an old spec (see git history): the bed (the farm's Sleep row) and the moon (the
night screen). 48 x 48 pixel icons into art/pixel.

Run from the repo root:  python3 frontend/scripts/draw-sleep-art.py
then python3 frontend/scripts/make-pixel-icons.py. Hand-made art can replace them."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

PIXEL = Path(__file__).resolve().parent.parent / "art" / "pixel"
INK = (52, 36, 28)
yy, xx = np.mgrid[0:48, 0:48]


def ring(mask):
    d = np.zeros_like(mask)
    for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
        d |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return d & ~mask


def rect(x0, y0, x1, y1):
    return (xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1)


def disc(cx, cy, r):
    return (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r


def tile():
    r = 9
    inside = np.ones((48, 48), bool)
    for cx, cy in [(r, r), (47 - r, r), (r, 47 - r), (47 - r, 47 - r)]:
        corner = ((xx < r) if cx == r else (xx > 47 - r)) & ((yy < r) if cy == r else (yy > 47 - r))
        inside &= ~corner | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    return inside


def bed():
    rgba = np.zeros((48, 48, 4), np.uint8)
    inside = tile()
    rgba[inside] = (60, 70, 130, 255)                     # night-blue wall
    rgba[inside & (yy >= 38)] = (120, 84, 56, 255)        # wooden floor
    for y, x in [(6, 30), (9, 40), (5, 12), (12, 22)]:
        rgba[y, x] = (250, 240, 180, 255)                 # stars in the window
    frame = rect(4, 20, 7, 40) | rect(40, 26, 43, 40) | rect(4, 34, 43, 37)
    mattress = rect(8, 28, 40, 33)
    blanket = rect(16, 26, 40, 33)
    pillow = rect(8, 25, 16, 29)
    rgba[frame] = (150, 100, 60, 255)
    rgba[mattress] = (245, 240, 230, 255)
    rgba[blanket] = (220, 110, 90, 255)
    rgba[blanket & ((xx + yy) % 6 == 0)] = (240, 170, 120, 255)
    rgba[pillow] = (255, 255, 255, 255)
    rgba[ring(frame | mattress | blanket | pillow) & inside] = (*INK, 255)
    # "Z z" above the pillow.
    for y, x0, x1 in [(12, 30, 35), (17, 30, 35)]:
        rgba[y, x0:x1 + 1] = (250, 250, 255, 255)
    for i in range(5):
        rgba[16 - i, 31 + i] = (250, 250, 255, 255)
    rgba[19:22, 37:40] = (250, 250, 255, 255)
    rgba[20, 38] = (60, 70, 130, 255)
    rgba[ring(inside)] = (0, 0, 0, 0)
    Image.fromarray(rgba, "RGBA").save(PIXEL / "menu-sleep.png")


def moon():
    rgba = np.zeros((48, 48, 4), np.uint8)
    crescent = disc(24, 24, 18) & ~disc(33, 18, 15)
    rgba[crescent] = (252, 232, 150, 255)
    rgba[crescent & (xx + yy < 40)] = (255, 246, 200, 255)
    for cx, cy, r in [(14, 30, 2), (18, 38, 1.5)]:
        rgba[disc(cx, cy, r) & crescent] = (232, 206, 120, 255)
    rgba[ring(crescent)] = (150, 120, 60, 255)
    Image.fromarray(rgba, "RGBA").save(PIXEL / "game-moon.png")


if __name__ == "__main__":
    bed()
    moon()
