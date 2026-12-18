#!/usr/bin/env python3
"""Draws the energy (bolt) and health (heart) icons, docs/specs/018-energy-health.md.

Run from the repo root:  python3 frontend/scripts/draw-stat-icons.py frontend/art/pixel
then python3 frontend/scripts/make-pixel-icons.py. Hand-made art in art/pixel can replace them."""
import numpy as np
from PIL import Image, ImageDraw
G = 48

def outline(mask):
    m = mask.copy()
    d = np.zeros_like(m)
    for dy, dx in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(1,1),(-1,1),(1,-1)]:
        d |= np.roll(np.roll(m, dy, 0), dx, 1)
    return d & ~m

def paint(mask, dark, mid, light, shade, highlight_fn, outdir, name):
    rgba = np.zeros((G, G, 4), np.uint8)
    ys, xs = np.nonzero(mask)
    cy, cx = ys.mean(), xs.mean()
    for y, x in zip(ys, xs):
        # light from the top left
        t = ((y - cy) + (x - cx)) / 30
        col = light if t < -0.35 else mid if t < 0.25 else shade
        rgba[y, x] = (*col, 255)
    for y, x in zip(*np.nonzero(highlight_fn(mask))):
        rgba[y, x] = (255, 255, 255, 255)
    rgba[outline(mask)] = (*dark, 255)
    Image.fromarray(rgba, "RGBA").save(f"{outdir}/{name}.png")

import sys
out = sys.argv[1]

# Energy: a lightning bolt.
img = Image.new("1", (G, G)); d = ImageDraw.Draw(img)
d.polygon([(29,3),(9,27),(21,27),(15,45),(39,18),(26,18),(34,3)], fill=1)
bolt = np.array(img, bool)
def bolt_hi(m):
    h = np.zeros_like(m)
    for y in range(6, 16): 
        xs = np.nonzero(m[y])[0]
        if len(xs) > 3: h[y, xs[0] + 1] = True
    return h
paint(bolt, (20, 40, 110), (52, 120, 230), (120, 185, 255), (35, 85, 185), bolt_hi, out, "stat-energy")

# Health: a heart.
yy, xx = np.mgrid[0:G, 0:G]
heart = ((xx - 14.5) ** 2 + (yy - 16.5) ** 2 <= 11.2 ** 2) | ((xx - 32.5) ** 2 + (yy - 16.5) ** 2 <= 11.2 ** 2)
img = Image.new("1", (G, G)); d = ImageDraw.Draw(img)
d.polygon([(4, 20), (43, 20), (24, 42), (23, 42)], fill=1)
heart |= np.array(img, bool)
def heart_hi(m):
    h = np.zeros_like(m)
    for (yy_, xx_) in [(9,11),(9,12),(10,10),(11,9),(12,9),(13,9)]:
        if m[yy_, xx_]: h[yy_, xx_] = True
    return h
paint(heart, (20, 80, 35), (60, 170, 75), (130, 215, 120), (40, 125, 55), heart_hi, out, "stat-health")
