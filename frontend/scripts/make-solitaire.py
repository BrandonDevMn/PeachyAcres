#!/usr/bin/env python3
"""Writes Solitaire's pictures from the user's source art (docs/ux/art.md): the plain felt, the lantern and the cat, and the
three buttons' pictures. All come on magenta.

frontend/art/solitaire/*.png -> frontend/public/solitaire/*.webp
Run from the repo root:  python3 frontend/scripts/make-solitaire.py
"""

from pathlib import Path

from PIL import Image

from cutout import cut_out, shrink

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "solitaire"
OUT = ROOT / "public" / "solitaire"
OUT.mkdir(parents=True, exist_ok=True)
BUTTON = 160

table = cut_out(ART / "table.png")
table = table.crop(table.getbbox())
# SOLI-3: only the plain felt is shown: the middle of the table, clear of its wood and its corners' leaves.
table.crop((215, 70, table.width - 215, table.height - 80)).convert("RGB").save(OUT / "felt.webp", "WEBP", quality=86, method=6)

sheet = cut_out(ART / "sheet.png", holes=True)
half, third = sheet.width // 2, sheet.width // 3
top = round(sheet.height * 0.545)  # between the two rows
for name, box in (("lantern", (0, 0, half - 60, top)), ("cat", (half - 60, 0, sheet.width, top))):
    picture = sheet.crop(box)
    picture = picture.crop(picture.getbbox())
    shrink(picture, (480, round(480 * picture.height / picture.width))).save(OUT / f"{name}.webp", "WEBP", quality=86, method=6)
for n, name in enumerate(("undo", "hint", "new-game")):
    picture = sheet.crop((n * third, top, (n + 1) * third, sheet.height))
    picture = picture.crop(picture.getbbox())
    side = max(picture.size) + 4
    square = Image.new("RGBA", (side, side))
    square.paste(picture, ((side - picture.width) // 2, (side - picture.height) // 2))
    shrink(square, (BUTTON, BUTTON)).save(OUT / f"{name}.webp", "WEBP", quality=88, method=6)

for f in sorted(OUT.iterdir()):
    print(f.name, Image.open(f).size, f.stat().st_size)
