#!/usr/bin/env python3
"""Writes the bonfire's pictures from the user's source art (docs/ux/art.md): the clearing, the tall one for full screen,
and the four flames, cut out of their black.

frontend/art/bonfire/*.png -> frontend/public/bonfire/*.webp
Run from the repo root:  python3 frontend/scripts/make-bonfire.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "bonfire"
OUT = ROOT / "public" / "bonfire"
OUT.mkdir(parents=True, exist_ok=True)
MAX_BYTES = 200_000

for name in ("scene", "scene-tall"):
    image = Image.open(ART / f"{name}.png").convert("RGB")
    for quality in range(85, 40, -5):
        image.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)
        if (OUT / f"{name}.webp").stat().st_size < MAX_BYTES:
            break

# Fire is light: the darker it is, the more of the night shows through. So its brightness is how solid it is, and no
# black is left round it. A few levels of the generator's not-quite-black go too.
sheet = np.array(Image.open(ART / "flames.png").convert("RGB")).astype(float)
light = sheet.max(axis=2)
alpha = np.clip((light - 16) / (200 - 16), 0, 1)
colour = np.clip(sheet / np.maximum(alpha, 1 / 255)[..., None], 0, 255)
colour = np.where((light > 16)[..., None], np.minimum(colour, sheet * 255 / np.maximum(light, 1)[..., None]), 0)
flames = np.dstack([colour, alpha * 255]).round().astype(np.uint8)

h, w = light.shape
quarters = [flames[y : y + h // 2, x : x + w // 2] for y in (0, h // 2) for x in (0, w // 2)]
# One box for all four, each from its own foot and middle, so they stand on the same spot.
feet = []
for q in quarters:
    ys, xs = np.where(q[..., 3] > 40)
    low = xs[ys > ys.max() - 40]
    feet.append((round((low.min() + low.max()) / 2), ys.max() + 1, max(xs.max() - (low.min() + low.max()) / 2, (low.min() + low.max()) / 2 - xs.min()), ys.max() + 1 - ys.min()))
half = int(max(f[2] for f in feet)) + 6
tall = max(f[3] for f in feet) + 6
for n, (q, (cx, foot, _, _)) in enumerate(zip(quarters, feet), 1):
    Image.fromarray(q).crop((cx - half, foot - tall, cx + half, foot)).save(OUT / f"flame-{n}.webp", "WEBP", quality=88, method=6)

for f in sorted(OUT.iterdir()):
    print(f.name, Image.open(f).size, f.stat().st_size)
