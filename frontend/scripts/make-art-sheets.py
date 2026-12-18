#!/usr/bin/env python3
"""Writes the art sheets for outside artists into docs/art/sheets (docs/art/brief.md):
- <sheet>-template.png: magenta squares (the background colour the importer removes) with each
  picture's id under its square, to be drawn over;
- <sheet>-current.png: the same grid with today's art, for reference.

Run from the repo root:  python3 frontend/scripts/make-art-sheets.py
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
from art_sheets import LABEL, SHEETS, layout  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT.parent / "docs" / "art" / "sheets"
MAGENTA = (255, 0, 255)


def font(size):
    for path in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def current(sheet, icon_id):
    if sheet["kind"] == "scene":
        p = ROOT / "public" / "scenes" / f"{icon_id}.png"
    else:
        p = ROOT / "public" / "icons" / f"{icon_id}.png"
    return Image.open(p).convert("RGBA") if p.exists() else None


def draw(sheet, with_art):
    (width, height), boxes = layout(sheet)
    img = Image.new("RGB", (width, height), (255, 255, 255))
    d = ImageDraw.Draw(img)
    f = font(14)
    for icon_id, (x, y, w, h) in boxes.items():
        if with_art:
            d.rectangle([x, y, x + w - 1, y + h - 1], fill=(236, 236, 236))
            art = current(sheet, icon_id)
            if art:
                big = art.resize((w, h), Image.NEAREST)
                img.paste(big, (x, y), big)
            else:
                d.text((x + 8, y + 8), "new", fill=(120, 120, 120), font=f)
        else:
            d.rectangle([x, y, x + w - 1, y + h - 1], fill=MAGENTA)
        d.rectangle([x - 1, y - 1, x + w, y + h], outline=(40, 40, 40))
        d.text((x + 2, y + h + 6), icon_id, fill=(20, 20, 20), font=f)
    return img


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for sheet in SHEETS:
        draw(sheet, False).save(OUT / f"{sheet['name']}-template.png")
        draw(sheet, True).save(OUT / f"{sheet['name']}-current.png")
        print(sheet["name"], layout(sheet)[0])


if __name__ == "__main__":
    main()
