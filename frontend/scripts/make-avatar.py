#!/usr/bin/env python3
"""Writes the avatar's two pictures from the user's farmer (docs/ux/avatar.md AVATAR-9, docs/ux/art.md).

The source is on magenta, with green skin, yellow hair and purple eyes, so each can be found by its color.

frontend/art/avatar/farmer.png -> frontend/public/avatar/
  farmer.webp  the farmer cut out, with plain outline where a player's color goes
  parts.webp   what to color. Red: 0 nothing, 80 skin, 160 hair, 240 eyes. Green: how light, 0 shadow to 255 light.
               Blue: how much of the pixel is color, the rest being outline (soft edges).
  pieces.webp, pieces-parts.webp  the same two for the pieces that move, side by side: the farmer's side and face without the arm and the
               eyes, the sleeve, the forearm, the eyes, and the lids of shut ones. Behind the arm is a patch made of the shirt and
               overalls beside it.
frontend/src/avatarPieces.ts  where each piece is on that sheet, and where it goes on the farmer.
Run from the repo root:  python3 frontend/scripts/make-avatar.py
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "avatar"
OUT.mkdir(parents=True, exist_ok=True)
OUTLINE = np.array([66, 28, 4], float)
PAD = 6

art = np.array(Image.open(ROOT / "art" / "avatar" / "farmer.png").convert("RGB"))
rgb = art.astype(float)
hsv = cv2.cvtColor(art, cv2.COLOR_RGB2HSV_FULL).astype(float)
H, S, V = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
y, x = np.mgrid[: art.shape[0], : art.shape[1]]
grow = lambda m, n: cv2.dilate(m.astype(np.uint8), np.ones((n, n), np.uint8)) > 0

# The two eyes, by hand: purple is close to the magenta.
eye_box = ((x > 625) & (x < 690) & (y > 395) & (y < 470)) | ((x > 722) & (x < 760) & (y > 390) & (y < 455))

# Magenta, and one pixel more for its soft edge. Only the farmer stays: the biggest piece.
back = grow((H > 285) & (H < 318) & (S > 0.55) & (V > 0.3) & ~eye_box, 3) & ~eye_box
_, label, stats, _ = cv2.connectedComponentsWithStats((~back).astype(np.uint8))
body = label == 1 + stats[1:, 4].argmax()

eyes = eye_box & (H > 255) & (H < 335) & (S > 0.3) & (V > 0.12)
skin = body & (H > 62) & (H < 130) & (S > 0.35) & (V > 0.3)
collar = (y > 530) & (x > 545)
hair = body & (H > 33) & (H <= 62) & (S > 0.5) & (V > 0.4) & (y < 548) & ~eye_box & ~collar
# Specks of hair color in the mouth aren't hair.
_, piece, sizes, _ = cv2.connectedComponentsWithStats(hair.astype(np.uint8))
hair &= sizes[piece, 4] > 200
skin |= body & (H > 55) & (H <= 62) & (S > 0.35) & (V > 0.3) & ~hair & ~eye_box & (y > 480) & (y < 520)

base = rgb.copy()
part = np.zeros(art.shape[:2], np.uint8)
tone = np.zeros(art.shape[:2])
cover = np.zeros(art.shape[:2])
light = rgb @ np.array([0.3, 0.59, 0.11])
taken = skin | hair | eyes
for code, mask in ((80, skin), (160, hair), (240, eyes)):
    low, mid, high = np.percentile(light[mask], [3, 50, 99])
    t = np.interp(light, [low, mid, high], [0, 0.6, 1])
    part[mask], tone[mask], cover[mask] = code, t[mask], 1
    # The soft edge between this color and the outline: part color, part outline.
    main = np.median(rgb[mask], axis=0)
    way = main - OUTLINE
    share = np.clip(((rgb - OUTLINE) @ way) / (way @ way), 0, 1)
    tinted = (H > 20) & (H < 140) if code != 240 else (H > 255) & (H < 345)
    if code == 80:
        tinted &= rgb[..., 1] > rgb[..., 0] * 0.8
    edge = body & grow(mask, 7) & ~taken & tinted & (S > 0.3) & (share < 0.95) & (V < 0.75)
    if code == 160:
        edge &= ~collar & (y < 548)
    if code == 240:
        edge &= eye_box
    part[edge], tone[edge], cover[edge] = code, 0.4, share[edge]
    taken = taken | edge
base[part > 0] = OUTLINE
# Outline that took on a little of the green beside it.
olive = body & (part == 0) & (H > 30) & (H < 140) & (V < 0.5) & grow(skin, 25)
base[olive] = OUTLINE
# A pink rim left on the outside of the outline.
rim = body & grow(~body, 7) & (rgb[..., 2] > rgb[..., 1] + 8) & (rgb[..., 0] > rgb[..., 1])
base[rim] = OUTLINE

ys, xs = np.where(body)
box = (slice(ys.min() - PAD, ys.max() + PAD + 1), slice(xs.min() - PAD, xs.max() + PAD + 1))
farmer = np.dstack([base, body * 255.0]).round().astype(np.uint8)
farmer[~body] = 0
parts = np.dstack([part, (tone * 255).round(), (cover * 255).round()]).astype(np.uint8)
parts[~body] = 0
# Lossless: the parts are numbers, and a color a shade off would show.
for name, picture in (("farmer", farmer), ("parts", parts)):
    Image.fromarray(picture[box]).save(OUT / f"{name}.webp", "WEBP", lossless=True, quality=100, method=6)
    print(name, Image.open(OUT / f"{name}.webp").size, (OUT / f"{name}.webp").stat().st_size)

# --- The farmer in pieces ---
h_, w_ = art.shape[:2]


def shape(points):
    """A mask from points on a 2.25 times enlargement of the arm, which starts at (360, 520) in the source."""
    m = np.zeros((h_, w_), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(points) / 2.25 + (360, 520)).astype(np.int32)], 255)
    return m > 0


sleeve = shape([(325, 112), (365, 103), (410, 118), (436, 170), (450, 260), (440, 350), (415, 395), (410, 500), (385, 545), (345, 560), (305, 500), (250, 458), (140, 458), (100, 495), (62, 470), (62, 380), (90, 300), (150, 290), (190, 190), (250, 130)])
forearm = shape([(130, 425), (250, 425), (305, 470), (330, 570), (372, 680), (372, 760), (290, 790), (260, 840), (120, 840), (35, 770), (35, 650), (80, 600), (100, 480)])
whole = np.dstack([base, body * 255.0])
codes = np.dstack([part, tone * 255, cover * 255]).astype(float)


def piece(mask):
    a, c = whole.copy(), codes.copy()
    keep = mask & body
    a[~keep], c[~keep] = 0, 0
    # A line of outline where it was cut through color.
    cut = keep & ~(cv2.erode(keep.astype(np.uint8), np.ones((13, 13), np.uint8)) > 0) & grow(body & ~keep, 13)
    a[cut, :3], c[cut] = OUTLINE, 0
    return a, c


# The body without the arm: its side is a line of outline, with the shirt and the overalls carried on up to it.
bare, bare_codes = whole.copy(), codes.copy()
gone = grow(sleeve | forearm, 5)
bare[gone], bare_codes[gone] = 0, 0
side = np.round(np.array([(372, 95), (335, 190), (318, 330), (322, 480), (292, 640), (262, 840), (262, 880)]) / 2.25 + (360, 520)).astype(np.int32)
room = np.zeros((h_, w_), np.uint8)
cv2.fillPoly(room, [np.vstack([side, [[569, 911], [569, 562]]]).astype(np.int32)], 255)
hole = (room > 0) & (bare[..., 3] == 0) & (y > 560)
tile = lambda patch: np.tile(patch, (h_ // patch.shape[0] + 1, w_ // patch.shape[1] + 1, 1))[:h_, :w_]
for where, patch in ((hole & (y < 735), whole[600:648, 470:530]), (hole & (y >= 735), whole[800:850, 560:610])):
    bare[where] = tile(patch)[where]
for top in (735, 776):  # the waistband's two seams
    bare[hole & (y >= top) & (y < top + 8)] = (47, 48, 70, 255)
line = np.zeros((h_, w_), np.uint8)
cv2.polylines(line, [side], False, 255, 13)
bare[line > 0], bare_codes[line > 0] = (*OUTLINE, 255), 0
_, label, stats, _ = cv2.connectedComponentsWithStats((bare[..., 3] > 0).astype(np.uint8))
loose = label != 1 + stats[1:, 4].argmax()
bare[loose], bare_codes[loose] = 0, 0

# The eyes: everything in their boxes that isn't face. Shut, the face goes on under them.
lids = grow(eye_box & body & (part != 80), 3) & eye_box & (x < 755)
seen, seen_codes = whole.copy(), codes.copy()
seen[~lids], seen_codes[~lids] = 0, 0
bare[lids, :3], bare_codes[lids] = OUTLINE, (80, 0.6 * 255, 255)

# Shut eyes: their upper lashes, twice so they're thick enough to see on the bar, where the middle of the eye was.
shut, shut_codes = np.zeros_like(whole), np.zeros_like(codes)
for left, right, down in ((625, 690, 34), (722, 755, 30)):
    lash = lids & (part == 0) & (rgb.max(axis=2) < 110) & (x >= left) & (x < right) & (y < 420)
    for step in (down, down - 7):
        moved = np.roll(lash, step, axis=0)
        shut[moved] = (*OUTLINE, 255)

arm_box = grow(sleeve | forearm, 9)
ys_, xs_ = np.where(arm_box)
side_box = np.zeros_like(arm_box)
side_box[ys_.min() : ys_.max() + 1, xs_.min() : xs_.max() + 40] = True
pieces = {
    # Laid over the farmer as they are, holes too.
    "side": (bare, bare_codes, side_box),
    "face": (bare, bare_codes, grow(lids, 5)),
    # Only what's painted.
    "sleeve": (*piece(sleeve), sleeve),
    "forearm": (*piece(forearm), forearm),
    "eyes": (seen, seen_codes, lids),
    "lids": (shut, shut_codes, shut[..., 3] > 0),
}
places, strips, at = {}, [], 0
tallest = max(int(np.ptp(np.where(m)[0])) + 1 for _, _, m in pieces.values())
for name, (a, c, m) in pieces.items():
    ys_, xs_ = np.where(m)
    cut = (slice(ys_.min(), ys_.max() + 1), slice(xs_.min(), xs_.max() + 1))
    high, wide = a[cut].shape[:2]
    pad = lambda z: np.pad(z[cut], ((0, tallest - high), (0, 0), (0, 0)))
    strips.append((pad(a), pad(c)))
    places[name] = {"sheet": at, "x": int(xs_.min() - box[1].start), "y": int(ys_.min() - box[0].start), "width": wide, "height": high}
    at += wide
for n, name in ((0, "pieces"), (1, "pieces-parts")):
    sheet = np.hstack([s[n] for s in strips]).round().astype(np.uint8)
    Image.fromarray(sheet).save(OUT / f"{name}.webp", "WEBP", lossless=True, quality=100, method=6)
    print(name, sheet.shape, (OUT / f"{name}.webp").stat().st_size)
lines = [f"  {name}: {{ {', '.join(f'{k}: {v}' for k, v in p.items())} }}," for name, p in places.items()]
(ROOT / "src" / "avatarPieces.ts").write_text(
    "// Written by scripts/make-avatar.py: where each moving piece is on its sheet, and where it goes on the farmer's picture.\n\n"
    f"export const PIECE_SHEET = {{ width: {at}, height: {tallest} }};\nexport const PIECES = {{\n" + "\n".join(lines) + "\n} as const;\n"
)
