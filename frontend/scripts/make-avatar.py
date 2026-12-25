#!/usr/bin/env python3
"""Writes the avatar's two pictures from the user's farmer (docs/ux/avatar.md AVATAR-9, docs/ux/art.md).

The source is on magenta, with green skin, yellow hair and purple eyes, so each can be found by its color.

frontend/art/avatar/farmer.png -> frontend/public/avatar/
  farmer.webp  the farmer cut out, with plain outline where a player's color goes
  parts.webp   what to color. Red: 0 nothing, 80 skin, 160 hair, 240 eyes. Green: how light, 0 shadow to 255 light.
               Blue: how much of the pixel is color, the rest being outline (soft edges).
Run from the repo root:  python3 frontend/scripts/make-avatar.py
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "avatar"
OUT.mkdir(parents=True, exist_ok=True)
OUTLINE = np.array([66, 28, 4], float)
PAD = 6

art = np.array(Image.open(ROOT / "art" / "avatar" / "farmer.png").convert("RGB"))
rgb = art.astype(float)
hsv = cv2.cvtColor(art, cv2.COLOR_RGB2HSV_FULL).astype(float)
H, S, V = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
y, x = np.mgrid[: art.shape[0], : art.shape[1]]
grow = lambda m, n: cv2.dilate(m.astype(np.uint8), np.ones((n, n), np.uint8)) > 0

# The two eyes, by hand: purple is close to the magenta.
eye_box = ((x > 625) & (x < 690) & (y > 395) & (y < 470)) | ((x > 722) & (x < 760) & (y > 390) & (y < 455))

# Magenta, and one pixel more for its soft edge. Only the farmer stays: the biggest piece.
back = grow((H > 285) & (H < 318) & (S > 0.55) & (V > 0.3) & ~eye_box, 3) & ~eye_box
_, label, stats, _ = cv2.connectedComponentsWithStats((~back).astype(np.uint8))
body = label == 1 + stats[1:, 4].argmax()

eyes = eye_box & (H > 255) & (H < 335) & (S > 0.3) & (V > 0.12)
skin = body & (H > 62) & (H < 130) & (S > 0.35) & (V > 0.3)
collar = (y > 530) & (x > 545)
hair = body & (H > 33) & (H <= 62) & (S > 0.5) & (V > 0.4) & (y < 548) & ~eye_box & ~collar
# Specks of hair color in the mouth aren't hair.
_, piece, sizes, _ = cv2.connectedComponentsWithStats(hair.astype(np.uint8))
hair &= sizes[piece, 4] > 200
skin |= body & (H > 55) & (H <= 62) & (S > 0.35) & (V > 0.3) & ~hair & ~eye_box & (y > 480) & (y < 520)

base = rgb.copy()
part = np.zeros(art.shape[:2], np.uint8)
tone = np.zeros(art.shape[:2])
cover = np.zeros(art.shape[:2])
light = rgb @ np.array([0.3, 0.59, 0.11])
taken = skin | hair | eyes
for code, mask in ((80, skin), (160, hair), (240, eyes)):
    low, mid, high = np.percentile(light[mask], [3, 50, 99])
    t = np.interp(light, [low, mid, high], [0, 0.6, 1])
    part[mask], tone[mask], cover[mask] = code, t[mask], 1
    # The soft edge between this color and the outline: part color, part outline.
    main = np.median(rgb[mask], axis=0)
    way = main - OUTLINE
    share = np.clip(((rgb - OUTLINE) @ way) / (way @ way), 0, 1)
    tinted = (H > 20) & (H < 140) if code != 240 else (H > 255) & (H < 345)
    if code == 80:
        tinted &= rgb[..., 1] > rgb[..., 0] * 0.8
    edge = body & grow(mask, 7) & ~taken & tinted & (S > 0.3) & (share < 0.95) & (V < 0.75)
    if code == 160:
        edge &= ~collar & (y < 548)
    if code == 240:
        edge &= eye_box
    part[edge], tone[edge], cover[edge] = code, 0.4, share[edge]
    taken = taken | edge
base[part > 0] = OUTLINE
# Outline that took on a little of the green beside it.
olive = body & (part == 0) & (H > 30) & (H < 140) & (V < 0.5) & grow(skin, 25)
base[olive] = OUTLINE
# A pink rim left on the outside of the outline.
rim = body & grow(~body, 7) & (rgb[..., 2] > rgb[..., 1] + 8) & (rgb[..., 0] > rgb[..., 1])
base[rim] = OUTLINE

ys, xs = np.where(body)
box = (slice(ys.min() - PAD, ys.max() + PAD + 1), slice(xs.min() - PAD, xs.max() + PAD + 1))
farmer = np.dstack([base, body * 255.0]).round().astype(np.uint8)
farmer[~body] = 0
parts = np.dstack([part, (tone * 255).round(), (cover * 255).round()]).astype(np.uint8)
parts[~body] = 0
# Lossless: the parts are numbers, and a color a shade off would show.
for name, picture in (("farmer", farmer), ("parts", parts)):
    Image.fromarray(picture[box]).save(OUT / f"{name}.webp", "WEBP", lossless=True, quality=100, method=6)
    print(name, Image.open(OUT / f"{name}.webp").size, (OUT / f"{name}.webp").stat().st_size)
