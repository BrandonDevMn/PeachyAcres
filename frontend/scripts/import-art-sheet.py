#!/usr/bin/env python3
"""Slices a finished art sheet back into the game (docs/art/brief.md).

    python3 frontend/scripts/import-art-sheet.py <sheet name, e.g. 3-items-and-ui> <finished.png>
    python3 frontend/scripts/make-pixel-icons.py

The finished sheet must keep the template's grid; any uniform size works (it is scaled to the
template first). Each square is cut out, the magenta background (and anything close to it) is
made transparent, and it is shrunk to its game size: icons to 48 x 48 into frontend/art/pixel
(hand-made art wins in make-pixel-icons.py), scenes to 256 x 240 into frontend/public/scenes.
A square left plain magenta is skipped, so a sheet can be done in parts.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from art_sheets import SCENE_COLORS, SHEETS, layout, native_size  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
# PEACHY_ART_OUT sends the output somewhere else (used to test the importer).
import os  # noqa: E402

_out = os.environ.get("PEACHY_ART_OUT")
PIXEL = Path(_out) / "pixel" if _out else ROOT / "art" / "pixel"
SCENES = Path(_out) / "scenes" if _out else ROOT / "public" / "scenes"


def key_out_magenta(rgba: np.ndarray) -> np.ndarray:
    r, g, b = (rgba[..., i].astype(int) for i in range(3))
    magenta = (r > 200) & (b > 200) & (g < 90)
    out = rgba.copy()
    out[magenta, 3] = 0
    return out


def shrink(img: Image.Image, size, scene: bool) -> Image.Image:
    small = img.resize(size, Image.BOX)
    arr = np.array(small)
    if not scene:
        arr[..., 3] = np.where(arr[..., 3] > 128, 255, 0)  # hard edges: fully clear or fully solid
    out = Image.fromarray(arr, "RGBA")
    if scene:
        return out.convert("RGB").quantize(colors=SCENE_COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    return out


def main(name: str, path: str):
    sheet = next((s for s in SHEETS if s["name"] == name), None)
    if not sheet:
        sys.exit(f"Unknown sheet {name}. Sheets: {', '.join(s['name'] for s in SHEETS)}")
    (width, height), boxes = layout(sheet)
    done = Image.open(path).convert("RGBA")
    if abs(done.width / done.height - width / height) > 0.02:
        sys.exit(f"{path} is {done.width} x {done.height}; the template is {width} x {height}. Keep the template's shape.")
    done = done.resize((width, height), Image.LANCZOS)
    scene = sheet["kind"] == "scene"
    written = []
    for icon_id, (x, y, w, h) in boxes.items():
        square = np.array(done.crop((x, y, x + w, y + h)))
        keyed = key_out_magenta(square)
        if (keyed[..., 3] > 0).mean() < 0.02:
            continue  # left empty: keep today's art
        out = shrink(Image.fromarray(keyed, "RGBA"), native_size(sheet), scene)
        target = (SCENES if scene else PIXEL) / f"{icon_id}.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        out.save(target)
        written.append(icon_id)
    print(f"{len(written)} pictures imported: {', '.join(written)}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
