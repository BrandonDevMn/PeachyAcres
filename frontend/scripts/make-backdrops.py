"""Writes the farm behind the game on wide screens from the user's source art (docs/ux/art.md ART-3).

frontend/art/backdrops/<season>.png -> frontend/public/backdrops/<season>.webp, trimmed a little on every
side (TRIM), since a picture can come with a stray line along its edge. Quality drops a little when a
busy picture would pass MAX_BYTES.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MAX_BYTES = 500_000
TRIM = (16, 9)  # keeps 16:9

out = ROOT / "public" / "backdrops"
out.mkdir(parents=True, exist_ok=True)
for src in sorted((ROOT / "art" / "backdrops").glob("*.png")):
    image = Image.open(src).convert("RGB")
    image = image.crop((TRIM[0], TRIM[1], image.width - TRIM[0], image.height - TRIM[1]))
    dest = out / f"{src.stem}.webp"
    for quality in range(88, 40, -4):
        image.save(dest, "WEBP", quality=quality, method=6)
        if dest.stat().st_size < MAX_BYTES:
            break
    print(dest.name, image.size, quality, dest.stat().st_size)
