"""Writes the served location banners from the user's source art (docs/ux/art.md ART, "Banners").

frontend/art/banners/<id>.png -> frontend/public/farm/<id>.webp, 1320 pixels wide: a 3x phone's
full width, so nothing is sharper than the screen can show and each file stays small.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
WIDTH = 1320

out = ROOT / "public" / "farm"
out.mkdir(parents=True, exist_ok=True)
for src in sorted((ROOT / "art" / "banners").glob("*.png")):
    image = Image.open(src).convert("RGB")
    image = image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)
    dest = out / f"{src.stem}.webp"
    image.save(dest, "WEBP", quality=85, method=6)
    print(dest.name, dest.stat().st_size)
