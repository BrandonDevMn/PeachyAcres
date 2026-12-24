#!/usr/bin/env python3
"""Shrink large fish from an image generator to 48 x 48 item art (docs/ux/art.md, "Importing").

  python3 -I import-fish.py <folder with item-<fish>.png> <frontend/art/pixel>

Each picture is one fish on flat magenta or flat bright green. The fish fills the icon's width like the others, loops in a tail
show through, and the outline stays dark: a pixel on the edge takes the darker half of what it covers, not the average.
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

GRID, MARGIN = 48, 1


def shrink(path: Path) -> Image.Image:
    big = cv2.cvtColor(cv2.imread(str(path)), cv2.COLOR_BGR2RGB).astype(np.float32)
    r, g, b = big[..., 0], big[..., 1], big[..., 2]
    green = big[2, 2, 1] > big[2, 2, 0]
    ground = (g - np.maximum(r, b) >= 110) if green else (np.minimum(r, b) - g >= 150)
    ground = cv2.dilate(ground.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0  # and its coloured rim
    ys, xs = np.where(~ground)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    cell = max(y1 - y0, x1 - x0) / (GRID - 2 * MARGIN)
    top, left = (y0 + y1) / 2 - cell * GRID / 2, (x0 + x1) / 2 - cell * GRID / 2
    solid, colour = np.zeros((GRID, GRID), bool), np.zeros((GRID, GRID, 3), np.float32)
    blocks = {}
    h, w = ground.shape
    for y in range(GRID):
        for x in range(GRID):
            rows = slice(max(0, round(top + y * cell)), min(h, round(top + (y + 1) * cell)))
            cols = slice(max(0, round(left + x * cell)), min(w, round(left + (x + 1) * cell)))
            here = ~ground[rows, cols]
            if here.size and here.mean() >= 0.45:
                solid[y, x] = True
                blocks[y, x] = big[rows, cols][here]
    around = np.pad(solid, 1)
    for (y, x), pixels in blocks.items():
        edge = not (around[y, x + 1] and around[y + 2, x + 1] and around[y + 1, x] and around[y + 1, x + 2])
        if edge:
            light = pixels.sum(1)
            pixels = pixels[light <= np.median(light)]
        colour[y, x] = pixels.mean(0)
    # A pinhole is the generator's background colour inside the fish, not a loop: it takes its neighbours' colour.
    count, holes = cv2.connectedComponents((~solid).astype(np.uint8), connectivity=4)
    for n in range(1, count):
        spot = holes == n
        if spot.sum() <= 4 and not (spot[0].any() or spot[-1].any() or spot[:, 0].any() or spot[:, -1].any()):
            ring = (cv2.dilate(spot.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0) & solid
            colour[spot] = np.median(colour[ring], axis=0)
            solid |= spot
    return Image.fromarray(np.dstack([colour, solid * 255]).astype(np.uint8), "RGBA")


if __name__ == "__main__":
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    for picture in sorted(source.rglob("item-*.png")):
        shrink(picture).save(target / picture.name, optimize=True)
