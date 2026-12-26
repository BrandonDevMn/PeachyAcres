#!/usr/bin/env python3
"""Fits what's drawn alone on the avatar: hats, masks, glasses and scarves (docs/ux/avatar.md AVATAR-19, docs/ux/art.md). A new one is a
picture on magenta, drawn at the farmer's angle, and a line in FITS.

frontend/art/avatar/{headwear,extras}/<id>.png -> frontend/public/avatar/<slot>/
  <id>-parts.webp what takes a color, as make-avatar.py writes it. The picture keeps its own paint, for a piece in its own color.
  <id>.webp       in front of the head, then a hat's far brim, which goes behind it
  <id>-fit.webp   red: what it hides of the farmer. Green: where its shadow falls. On the whole frame.
frontend/src/avatarFits.ts  where each goes on the frame.
Run from the repo root:  python3 frontend/scripts/make-headwear.py
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FRAME = (720, 1180)
CORNER = np.array([-265, 96])
OUTLINE = np.array([66, 28, 4], float)

# scale, turn, and where its middle goes on the farmer's 1254 square source. `under`: a hat's underside, on its own source.
# `collar`: a mask replaces the head: what of the farmer is above this row goes. `hold`: another point than its middle.
FITS = {
    "headwear/straw-hat": {"scale": 0.66, "turn": -7, "at": (602, 288), "under": [(585, 800), (625, 775), (655, 740), (690, 708), (745, 680), (790, 655), (825, 645), (850, 622), (900, 606), (980, 606), (1000, 618), (1030, 622), (1062, 650), (1100, 650), (1100, 740), (960, 800), (700, 840), (585, 830)]},
    "headwear/rain-hat": {"scale": 0.60, "turn": 2, "at": (588, 300), "under": [(880, 640), (960, 618), (1040, 622), (1100, 650), (1100, 720), (880, 715)]},
    "headwear/wizard-hat": {"scale": 0.70, "turn": -4, "at": (589, 178), "under": [(890, 870), (930, 805), (1000, 755), (1060, 765), (1080, 835), (980, 880), (890, 890)]},
    "headwear/aviator-cap": {"scale": 0.67, "turn": 0, "at": (600, 318), "under": [(800, 655), (880, 640), (990, 640), (990, 910), (850, 910), (800, 800)]},
    "headwear/captains-cap": {"scale": 0.55, "turn": 2, "at": (598, 246)},
    "headwear/goggles": {"scale": 0.38, "turn": -2, "at": (610, 306), "over": True},
    "headwear/jack-o-lantern": {"scale": 0.93, "turn": 0, "at": (615, 354), "collar": 548},
    "glasses/round-glasses": {"scale": 0.25, "turn": 6, "at": (655, 435), "hold": (617, 643), "over": True},
    "glasses/honeycomb-frames": {"scale": 0.212, "turn": -5, "at": (664, 429), "over": True},
    "scarf/scarf": {"scale": 0.40, "turn": 0, "at": (628, 622), "over": True},
}

# What takes a color, by its hue in degrees, how strong it is and how bright. What `lens` rings in (goggles' glass) stays, and a `ribbon`.
CLOTH = {
    "headwear/straw-hat": {"hue": (24, 70), "full": 0.25, "bright": 0.32, "ribbon": 30},
    "headwear/rain-hat": {"hue": (24, 72), "full": 0.3, "bright": 0.32},
    "headwear/wizard-hat": {"hue": (46, 100), "full": 0.2, "bright": 0.16},
    "headwear/aviator-cap": {"hue": (0, 27), "full": 0.4, "bright": 0.28, "lens": (28, 60)},
    "headwear/captains-cap": {"hue": (205, 275), "full": 0.15, "bright": 0.14},
    "headwear/goggles": {"hue": (27, 70), "full": 0.4, "bright": 0.34},
    "headwear/jack-o-lantern": {"hue": (12, 45), "full": 0.5, "bright": 0.35},
    "glasses/round-glasses": {"hue": (14, 70), "full": 0.3, "bright": 0.36},
    "glasses/honeycomb-frames": {"hue": (14, 70), "full": 0.3, "bright": 0.45},
    "scarf/scarf": {"hue": (255, 310), "full": 0.27, "bright": 0},
}


def place(rgb, mask, matrix, small):
    """The masked part of the picture on the frame, with solid pixels only."""
    p = np.dstack([rgb, np.full(rgb.shape[:2], 255)]).astype(np.float32)
    p[~mask] = 0
    w = cv2.warpAffine(p, matrix, FRAME, flags=cv2.INTER_AREA if small else cv2.INTER_LINEAR)
    a = w[..., 3:] / 255
    out = np.dstack([w[..., :3] / np.maximum(a, 1e-3), np.full(a.shape, 255)]).clip(0, 255)
    out[a[..., 0] <= 0.5] = 0
    return out


lines = []
for key, fit in FITS.items():
    slot, name = key.split("/")
    folder = ROOT / "public" / "avatar" / slot
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob(f"{name}*"):
        old.unlink()
    rgb = np.array(Image.open(ROOT / "art" / "avatar" / ("headwear" if slot == "headwear" else "extras") / f"{name}.png").convert("RGB"))
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV_FULL).astype(float)
    hue, full, bright = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
    # The scarf is purple, close to the magenta, so for it only the very color of the background goes.
    back = (hue > 294) & (hue < 306) & (full > 0.85) & (bright > 0.85) if slot == "scarf" else (hue > 280) & (hue < 322) & (full > 0.5) & (bright > 0.3)
    thing = cv2.dilate(back.astype(np.uint8), np.ones((3, 3), np.uint8)) == 0
    ys, xs = np.where(thing)
    middle = fit.get("hold", ((xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2))
    small = fit["scale"] < 0.5
    matrix = cv2.getRotationMatrix2D(middle, fit["turn"], fit["scale"])
    matrix[:, 2] += np.array(fit["at"]) + CORNER - middle
    under = np.zeros(thing.shape, np.uint8)
    if "under" in fit:
        cv2.fillPoly(under, [np.array(fit["under"], np.int32)], 255)
    front = place(rgb, thing & (under == 0), matrix, small)
    behind = place(rgb, thing & (under > 0), matrix, small)

    pieces, at, places = [], 0, {}
    for part, p in (("front", front), ("back", behind)):
        if not p[..., 3].any():
            continue
        y, x = np.where(p[..., 3] > 0)
        box = p[y.min() : y.max() + 1, x.min() : x.max() + 1]
        pieces.append(box)
        places[part] = (at, int(x.min()), int(y.min()), box.shape[1], box.shape[0])
        at += box.shape[1]
    tall = max(p.shape[0] for p in pieces)
    sheet = np.hstack([np.pad(p, ((0, tall - p.shape[0]), (0, 0), (0, 0))) for p in pieces]).round().astype(np.uint8)
    codes = np.zeros((tall, at, 3), np.uint8)
    rule = CLOTH[key]
    h2 = cv2.cvtColor(sheet[..., :3], cv2.COLOR_RGB2HSV_FULL).astype(float)
    hue2, full2, bright2, there = h2[..., 0] * 360 / 256, h2[..., 1] / 255, h2[..., 2] / 255, sheet[..., 3] > 0
    cloth = there & (hue2 >= rule["hue"][0]) & (hue2 < rule["hue"][1]) & (full2 > rule["full"]) & (bright2 > rule["bright"])
    if "lens" in rule:
        gold = there & (hue2 >= rule["lens"][0]) & (hue2 < rule["lens"][1]) & (bright2 > 0.5)
        gold = cv2.morphologyEx(gold.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        contours, tree = cv2.findContours(gold, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        for contour, nest in zip(contours, tree[0]):
            if nest[3] >= 0 and 300 < cv2.contourArea(contour) < 12000:
                inside = np.zeros(gold.shape, np.uint8)
                cv2.fillPoly(inside, [contour], 1)
                cloth &= inside == 0
    if "ribbon" in rule:  # a band close to the cloth's own color: its middle, then out to its edges
        band = cv2.morphologyEx((there & (hue2 > 8) & (hue2 < rule["ribbon"]) & (bright2 > 0.75)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
        _, piece, sizes, _ = cv2.connectedComponentsWithStats(cv2.dilate(band, np.ones((5, 5), np.uint8)))
        band = band * (piece == 1 + sizes[1:, 4].argmax()).astype(np.uint8)
        band = cv2.morphologyEx(band, cv2.MORPH_CLOSE, np.ones((41, 41), np.uint8))
        cloth &= cv2.dilate(band, np.ones((5, 5), np.uint8)) == 0
    light = sheet[..., :3] @ np.array([0.3, 0.59, 0.11])
    low, mid, high = np.percentile(light[cloth], [3, 50, 99])
    codes[cloth] = np.stack([np.full(cloth.sum(), 200), np.interp(light[cloth], [low, mid, high], [0, 153, 255]), np.full(cloth.sum(), 255)], -1)
    # The soft edge between the color and the outline.
    way = np.median(sheet[cloth][:, :3], axis=0) - OUTLINE
    share = np.clip(((sheet[..., :3] - OUTLINE) @ way) / (way @ way), 0, 1)
    off = np.linalg.norm(sheet[..., :3] - (OUTLINE + share[..., None] * way), axis=2)
    edge = there & ~cloth & (cv2.dilate(cloth.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & (off < 45) & (share < 0.95)
    codes[edge] = np.stack([np.full(edge.sum(), 200), np.full(edge.sum(), 90), share[edge] * 255], -1)
    Image.fromarray(codes).save(folder / f"{name}-parts.webp", "WEBP", lossless=True, quality=100, method=6)
    if slot == "scarf":  # purple, like the clothes' sheets: no paint of its own
        sheet[cloth, :3] = OUTLINE
    Image.fromarray(sheet).save(folder / f"{name}.webp", "WEBP", lossless=True, quality=100, method=6)

    if not fit.get("over"):
        solid = (front[..., 3] > 0) | (behind[..., 3] > 0)
        row = np.arange(FRAME[1])[:, None]
        if "collar" in fit:
            hides = np.broadcast_to(row < fit["collar"] + CORNER[1], solid.shape)
        else:  # hair over a hat's top edge would poke through it
            hides = (row < np.argmax(solid, axis=0)[None]) & solid.any(axis=0)[None]
        top = front[..., 3] > 0
        drop = 20 if "collar" in fit else 26
        shade = np.roll(top, drop, axis=0) & ~top & (row > 281) & (row < 660)
        Image.fromarray(np.dstack([hides * 255, shade * 255, solid * 0]).astype(np.uint8)).save(folder / f"{name}-fit.webp", "WEBP", lossless=True, quality=100, method=6)
    lines.append(f'  "{key}": {{ width: {at}, height: {tall}, pieces: {{ {", ".join(f"{p}: [{", ".join(map(str, v))}]" for p, v in places.items())} }} }},')

(ROOT / "src" / "avatarFits.ts").write_text(
    'import type { Piece } from "./avatarPieces";\n\n// Written by scripts/make-headwear.py, in the same way as avatarPieces.ts.\n\n'
    "export const FITS: Record<string, { width: number; height: number; pieces: Record<string, Piece> }> = {\n" + "\n".join(lines) + "\n};\n"
)
print("\n".join(lines))
