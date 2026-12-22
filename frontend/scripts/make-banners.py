"""Writes the served location banners from the user's source art (docs/ux/art.md ART, "Banners").

frontend/art/banners/<id>.png -> frontend/public/farm/<id>.webp, or public/town/ for a town-<place>
banner. 1320 pixels wide: a 3x phone's full width, so nothing is sharper than the screen can show
and each file stays small. Quality drops a little when a busy picture would pass MAX_BYTES (ART-1).
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WIDTH = 1320

MAX_BYTES = 200_000

for src in sorted((ROOT / "art" / "banners").glob("*.png")):
    out = ROOT / "public" / ("town" if src.stem.startswith("town-") else "farm")
    out.mkdir(parents=True, exist_ok=True)
    image = Image.open(src).convert("RGB")
    image = image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)
    dest = out / f"{src.stem}.webp"
    for quality in range(85, 40, -5):
        image.save(dest, "WEBP", quality=quality, method=6)
        if dest.stat().st_size < MAX_BYTES:
            break
    print(dest.name, quality, dest.stat().st_size)
