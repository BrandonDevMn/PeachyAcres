"""Cuts icons side by side on one magenta sheet to 48 x 48 (docs/ux/art.md, "Importing").

  python3 -I import-icon-sheet.py sheet.png <id> <id> ...      left to right, into frontend/art/pixel/

The magenta goes before the picture is shrunk, holes inside it too, so no pink rim is left and it takes none of the 32 colours.
So nothing on the sheet can be pink or purple.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "art" / "pixel"
GRID, COLOURS = 48, 32


def main(sheet, ids):
    rgb = np.asarray(Image.open(sheet).convert("RGB")).astype(float)
    solid = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] < 60
    inked = np.append(solid.any(axis=0), False)
    edges = np.flatnonzero(np.diff(np.concatenate([[False], inked]).astype(int)))
    runs = [(a, b) for a, b in zip(edges[::2], edges[1::2]) if b - a > 100]
    if len(runs) != len(ids):
        raise SystemExit(f"{len(runs)} pictures on the sheet, {len(ids)} names")
    for (a, b), name in zip(runs, ids):
        rows = np.flatnonzero(solid[:, a:b].any(axis=1))
        top, bottom = rows[0], rows[-1] + 1
        side = int(max(b - a, bottom - top) * 1.02)
        colour, alpha = np.zeros((side, side, 3)), np.zeros((side, side))
        y, x = (side - (bottom - top)) // 2, (side - (b - a)) // 2
        alpha[y : y + bottom - top, x : x + b - a] = solid[top:bottom, a:b]
        colour[y : y + bottom - top, x : x + b - a] = rgb[top:bottom, a:b]
        shrink = lambda m: np.asarray(Image.fromarray(m.astype(np.float32)).resize((GRID, GRID), Image.BOX))
        share = shrink(alpha)
        there = share > 0.5
        small = np.dstack([shrink(colour[..., c] * alpha) / np.maximum(share, 1e-6) for c in range(3)])
        # Only the picture's own pixels choose the colours.
        own = Image.fromarray(small[there].clip(0, 255).astype(np.uint8)[None])
        out = np.zeros((GRID, GRID, 4), np.uint8)
        out[there, :3] = np.asarray(own.quantize(COLOURS, method=Image.Quantize.MEDIANCUT, kmeans=4, dither=Image.Dither.NONE).convert("RGB"))[0]
        out[there, 3] = 255
        Image.fromarray(out).save(OUT / f"{name}.png")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
