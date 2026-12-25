#!/usr/bin/env python3
"""Fits hats and masks on the avatar (docs/ux/avatar.md AVATAR-19, docs/ux/art.md). A new one is a picture on magenta, drawn at the
farmer's angle, and a line in FITS.

frontend/art/avatar/headwear/<id>.png -> frontend/public/avatar/headwear/
  <id>.webp        in front of the head, on the avatar's frame (700 by 1040, the farmer at 96, 141)
  <id>-back.webp   behind the head: the underside of a hat's far brim
  <id>-fit.webp    red: what it hides of the farmer. Green: where its shadow falls.
  <id>-icon.png    for its button
Run from the repo root:  python3 frontend/scripts/make-headwear.py
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "avatar" / "headwear"
OUT = ROOT / "public" / "avatar" / "headwear"
OUT.mkdir(parents=True, exist_ok=True)
FRAME = (700, 1040)
FARMER = (96, 141)

# scale, turn, and where its middle goes on the farmer's own picture. `under`: a hat's underside, on the source picture.
# `collar`: a mask replaces the head: what of the farmer is above this goes.
FITS = {
    "straw-hat": {"scale": 0.66, "turn": -7, "middle": (231, 103), "under": [(585, 800), (625, 775), (655, 740), (690, 708), (745, 680), (790, 655), (825, 645), (850, 622), (900, 606), (980, 606), (1000, 618), (1030, 622), (1062, 650), (1100, 650), (1100, 740), (960, 800), (700, 840), (585, 830)]},
    "jack-o-lantern": {"scale": 0.93, "turn": 0, "middle": (244, 169), "collar": 363},
}


def place(rgb, mask, matrix):
    """The masked part of the picture on the frame, with solid pixels only."""
    p = np.dstack([rgb, np.full(rgb.shape[:2], 255)]).astype(np.float32)
    p[~mask] = 0
    small = matrix[0, 0] ** 2 + matrix[0, 1] ** 2 < 0.25
    w = cv2.warpAffine(p, matrix, FRAME, flags=cv2.INTER_AREA if small else cv2.INTER_LINEAR)
    a = w[..., 3:] / 255
    out = np.dstack([w[..., :3] / np.maximum(a, 1e-3), np.full(a.shape, 255)]).clip(0, 255)
    out[a[..., 0] <= 0.5] = 0
    return out.round().astype(np.uint8)


for name, fit in FITS.items():
    rgb = np.array(Image.open(ART / f"{name}.png").convert("RGB"))
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV_FULL).astype(float)
    hue = hsv[..., 0] * 360 / 256
    back = (hue > 285) & (hue < 320) & (hsv[..., 1] > 130) & (hsv[..., 2] > 70)
    thing = cv2.dilate(back.astype(np.uint8), np.ones((3, 3), np.uint8)) == 0
    ys, xs = np.where(thing)
    middle = ((xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2)
    matrix = cv2.getRotationMatrix2D(middle, fit["turn"], fit["scale"])
    matrix[:, 2] += np.array(fit["middle"]) + FARMER - middle
    under = np.zeros(thing.shape, np.uint8)
    if "under" in fit:
        cv2.fillPoly(under, [np.array(fit["under"], np.int32)], 255)
    front = place(rgb, thing & (under == 0), matrix)
    behind = place(rgb, thing & (under > 0), matrix)

    solid = (front[..., 3] > 0) | (behind[..., 3] > 0)
    row = np.arange(FRAME[1])[:, None]
    if "collar" in fit:
        hides = np.broadcast_to(row < FARMER[1] + fit["collar"], solid.shape)
    else:  # hair over a hat's top edge would poke through it
        hides = (row < np.argmax(solid, axis=0)[None]) & solid.any(axis=0)[None]
    top = front[..., 3] > 0
    drop = 20 if "collar" in fit else 26
    shade = np.roll(top, drop, axis=0) & ~top
    shade[: FARMER[1]] = False
    Image.fromarray(front).save(OUT / f"{name}.webp", "WEBP", lossless=True, quality=100, method=6)
    Image.fromarray(behind).save(OUT / f"{name}-back.webp", "WEBP", lossless=True, quality=100, method=6)
    Image.fromarray(np.dstack([hides * 255, shade * 255, solid * 0]).astype(np.uint8)).save(OUT / f"{name}-fit.webp", "WEBP", lossless=True, quality=100, method=6)
    cut = np.dstack([rgb, thing * 255]).astype(np.uint8)[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    icon = Image.fromarray(cut)
    icon.thumbnail((120, 120), Image.LANCZOS)
    icon.save(OUT / f"{name}-icon.png")
    print(name, "front", np.where(top)[1].min(), np.where(top)[1].max(), np.where(top)[0].min(), [f.stat().st_size for f in sorted(OUT.glob(f"{name}*"))])
