#!/usr/bin/env python3
"""Writes the aquarium's pictures from the user's source art (docs/ux/art.md): the tank, the tall one for full screen,
and the bubble, cut out of its magenta.

frontend/art/aquarium/*.png -> frontend/public/aquarium/*.webp
Run from the repo root:  python3 frontend/scripts/make-aquarium.py
"""

from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "aquarium"
OUT = ROOT / "public" / "aquarium"
OUT.mkdir(parents=True, exist_ok=True)

for name in ("tank", "tank-tall"):
    image = Image.open(ART / f"{name}.png").convert("RGB")
    # The generator rounds the very corners off: lose a few pixels all round.
    edge = round(image.width * 0.012)
    image = image.crop((edge, edge, image.width - edge, image.height - edge))
    image.save(OUT / f"{name}.webp", "WEBP", quality=85, method=6)

# The bubble is a circle, so its edge is measured, not guessed from the colours: no pink rim.
a = np.array(Image.open(ART / "bubble.png").convert("RGB")).astype(int)
ys, xs = np.where(~((a[..., 0] > 200) & (a[..., 1] < 90) & (a[..., 2] > 200)))
cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
r = min(xs.max() - xs.min(), ys.max() - ys.min()) / 2 - 8
yy, xx = np.mgrid[: a.shape[0], : a.shape[1]]
alpha = np.clip(r - np.hypot(xx - cx, yy - cy), 0, 1) * 255
image = Image.fromarray(np.dstack([a, alpha]).astype(np.uint8))
box = tuple(round(v) for v in (cx - r, cy - r, cx + r, cy + r))
image.crop(box).resize((96, 96), Image.LANCZOS).save(OUT / "bubble.webp", "WEBP", quality=90, method=6)

for f in sorted(OUT.iterdir()):
    print(f.name, Image.open(f).size, f.stat().st_size)
