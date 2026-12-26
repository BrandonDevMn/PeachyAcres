#!/usr/bin/env python3
"""Writes the action stages (docs/ux/avatar.md AVATAR-23): the user's empty pond, mine and woods, sized like a banner (ART-1).

frontend/art/avatar/stages/*.png -> frontend/public/avatar/stages/*.webp
Run from the repo root:  python3 frontend/scripts/make-stages.py
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "avatar" / "stages"
OUT.mkdir(parents=True, exist_ok=True)
for file in sorted((ROOT / "art" / "avatar" / "stages").glob("*.png")):
    image = Image.open(file).convert("RGB").resize((1320, 440), Image.LANCZOS)
    for quality in range(88, 40, -4):
        image.save(OUT / f"{file.stem}.webp", "WEBP", quality=quality, method=6)
        if (OUT / f"{file.stem}.webp").stat().st_size < 200_000:
            break
    print(file.stem, (OUT / f"{file.stem}.webp").stat().st_size)
