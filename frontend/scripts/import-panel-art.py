#!/usr/bin/env python3
"""Imports art delivered as panels split by gutters (the foraging delivery of 2026-12-18), when the
panels don't follow the template sheet.

    python3 frontend/scripts/import-panel-art.py icons  <image.png> <id,id,...>
    python3 frontend/scripts/import-panel-art.py scenes <image.png> <id,id,...> [left share]

Panels are found row by row, then column by column inside each row, by their gutters (white
for icons, dark brown for scenes), in reading order. A panel left plain magenta is skipped.

- icons: magenta keyed out, padded to a square, shrunk to 48 x 48 into frontend/art/pixel (then
  run make-pixel-icons.py). Animation frames (ids anim-* and enemy-*) are first trimmed to one shared box
  around what they draw, so the figure fills the frame and keeps its anchor.
- scenes: a window with the scene's shape (256 x 240) is cut from each wide panel, starting a
  share from the left (default 0.08, to keep the foreground tree), shrunk and reduced to 64
  colours into frontend/public/scenes. Ids are given per panel (e.g. blossomwood-grove-1).
"""
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from art_sheets import SCENE_COLORS, SCENE_SIZE  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
_out = os.environ.get("PEACHY_ART_OUT")
PIXEL = Path(_out) / "pixel" if _out else ROOT / "art" / "pixel"
SCENES = Path(_out) / "scenes" if _out else ROOT / "public" / "scenes"


def runs(gutter_share, min_len=40):
    """Stretches that aren't gutter, longer than min_len pixels."""
    out, start = [], None
    for i, g in enumerate(gutter_share):
        if g < 0.9 and start is None:
            start = i
        if g >= 0.9 and start is not None:
            out.append((start, i))
            start = None
    if start is not None:
        out.append((start, len(gutter_share)))
    return [r for r in out if r[1] - r[0] > min_len]


def panels(img: np.ndarray, gutter: np.ndarray):
    boxes = []
    for y0, y1 in runs(gutter.mean(axis=1)):
        for x0, x1 in runs(gutter[y0:y1].mean(axis=0)):
            boxes.append((x0, y0, x1, y1))
    return boxes


def magenta(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    pure = (r > 200) & (b > 200) & (g < 90)
    # Its soft edges against the art (pinkish-purple) count only where they touch the background,
    # so purple art (the Fairy Truffle) keeps its colour.
    soft = (r > 150) & (b > 150) & (g < r - 70) & (g < b - 70)
    mask = pure
    for _ in range(3):
        grown = mask.copy()
        grown[1:] |= mask[:-1]
        grown[:-1] |= mask[1:]
        grown[:, 1:] |= mask[:, :-1]
        grown[:, :-1] |= mask[:, 1:]
        mask = mask | (grown & soft)
    return mask


def main(kind: str, path: str, ids: list[str], left: float):
    rgb = np.array(Image.open(path).convert("RGB"))
    if kind == "icons":
        gutter = rgb.min(axis=2) > 235
    else:
        gutter = rgb.max(axis=2) < 90
    found = [b for b in panels(rgb, gutter)]
    if kind == "icons":
        found = [b for b in found if not magenta(rgb[b[1] : b[3], b[0] : b[2]]).mean() > 0.98]
    if len(found) != len(ids):
        sys.exit(f"Found {len(found)} panels; expected {len(ids)}.")
    # Animation frames: trim every frame to the same box around what all of them draw, so the
    # figure fills the icon and keeps its anchor from frame to frame.
    if kind == "icons" and all(i.startswith(("anim-", "enemy-")) for i in ids):
        size = (min(b[3] - b[1] for b in found), min(b[2] - b[0] for b in found))
        drawn = np.zeros(size, bool)
        for x0, y0, _, _ in found:
            drawn |= ~magenta(rgb[y0 : y0 + size[0], x0 : x0 + size[1]])
        ys, xs = np.where(drawn)
        top, bottom, left, right = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        found = [(x0 + left, y0 + top, x0 + right, y0 + bottom) for x0, y0, _, _ in found]
    for (x0, y0, x1, y1), art_id in zip(found, ids):
        panel = rgb[y0:y1, x0:x1]
        if kind == "icons":
            rgba = np.dstack([panel, np.where(magenta(panel), 0, 255).astype(np.uint8)])
            h, w = panel.shape[:2]
            side = max(h, w)
            square = np.zeros((side, side, 4), np.uint8)
            square[(side - h) // 2 : (side - h) // 2 + h, (side - w) // 2 : (side - w) // 2 + w] = rgba
            small = np.array(Image.fromarray(square, "RGBA").resize((48, 48), Image.BOX))
            small[..., 3] = np.where(small[..., 3] > 128, 255, 0)
            PIXEL.mkdir(parents=True, exist_ok=True)
            Image.fromarray(small, "RGBA").save(PIXEL / f"{art_id}.png")
        else:
            h, w = panel.shape[:2]
            sw, sh = SCENE_SIZE
            cw = min(w, round(h * sw / sh))
            cx = min(round(w * left), w - cw)
            out = Image.fromarray(panel[:, cx : cx + cw]).resize(SCENE_SIZE, Image.BOX)
            out = out.quantize(colors=SCENE_COLORS, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
            SCENES.mkdir(parents=True, exist_ok=True)
            out.save(SCENES / f"{art_id}.png", optimize=True)
    print(f"{len(ids)} {kind} imported: {', '.join(ids)}")


if __name__ == "__main__":
    if len(sys.argv) not in (4, 5) or sys.argv[1] not in ("icons", "scenes"):
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3].split(","), float(sys.argv[4]) if len(sys.argv) == 5 else 0.08)
