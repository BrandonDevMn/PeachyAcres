#!/usr/bin/env python3
"""Cuts the avatar's pictures into pieces that all go together (docs/ux/avatar.md AVATAR-9, docs/ux/art.md).

Every source is the same farmer in the same pose, on magenta, 1254 square, so a piece of one fits all the others. Colors say what's what:
green skin, yellow hair, purple eyes, cyan beard, and for the clothes red tops, blue bottoms and gray shoes.

frontend/art/avatar/{farmer.png,clothes,people} -> frontend/public/avatar/<slot>/
  <id>.webp        its pieces side by side, with plain outline where a player's color goes
  <id>-parts.webp  what to color. Red: 0 nothing, 40 skin, 80 hair, 120 beard, 160 eyes, 200 the piece's own color. Green: how light,
                   0 shadow to 255 light. Blue: how much of the pixel is color, the rest being outline (soft edges).
frontend/src/avatarPieces.ts  where each piece is on its sheet, and where it goes on the avatar's frame.
Run from the repo root:  python3 frontend/scripts/make-avatar.py   (then make-headwear.py)
"""

from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art" / "avatar"
OUT = ROOT / "public" / "avatar"
OUTLINE = np.array([66, 28, 4], float)
SIZE = 1254
# The frame every piece is placed on (src/avatarLook.ts FRAME): where the source's corner is on it.
FRAME = (720, 1180)
CORNER = (-265, 96)
SKIN, HAIR, BEARD, EYES, OWN = 40, 80, 120, 160, 200

y, x = np.mgrid[:SIZE, :SIZE]
grow = lambda m, n: cv2.dilate(m.astype(np.uint8), np.ones((n, n), np.uint8)) > 0
away = lambda m: cv2.distanceTransform((~m).astype(np.uint8), cv2.DIST_L2, 5) if m.any() else np.full(m.shape, 1e6)
# Purple is close to the magenta, so the eyes are found by where they are.
EYE_BOX = ((x > 622) & (x < 692) & (y > 392) & (y < 472)) | ((x > 720) & (x < 762) & (y > 388) & (y < 457))


def shape(points):
    """A mask from points on a 2.25 times enlargement of the near arm, which starts at (360, 520)."""
    m = np.zeros((SIZE, SIZE), np.uint8)
    cv2.fillPoly(m, [np.round(np.array(points) / 2.25 + (360, 520)).astype(np.int32)], 255)
    return m > 0


SLEEVE = shape([(325, 112), (365, 103), (410, 118), (436, 170), (450, 260), (440, 350), (415, 395), (410, 500), (385, 545), (345, 560), (305, 500), (250, 458), (140, 458), (100, 495), (62, 470), (62, 380), (90, 300), (150, 290), (190, 190), (250, 130)])
FOREARM = shape([(130, 425), (250, 425), (305, 470), (330, 570), (372, 680), (372, 760), (290, 790), (260, 840), (120, 840), (35, 770), (35, 650), (80, 600), (100, 480)])
ARM = SLEEVE | FOREARM
# The farmer's side behind the arm, from the armpit to the hip.
SIDE = [(525, 556), (509, 604), (501, 667), (503, 733), (490, 804), (476, 893), (470, 960)]
side_at = np.interp(np.arange(SIZE), [p[1] for p in SIDE], [p[0] for p in SIDE])


class Look:
    """One source, taken apart: `pixels` is the picture with its colors taken out, `codes` what to put back."""

    def __init__(self, file, own_top="red", own_shoes="gray"):
        self.rgb = np.array(Image.open(ART / file).convert("RGB"))
        hsv = cv2.cvtColor(self.rgb, cv2.COLOR_RGB2HSV_FULL).astype(float)
        H, S, V = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
        back = grow((H > 280) & (H < 322) & (S > 0.5) & (V > 0.3) & ~EYE_BOX, 3) & ~EYE_BOX
        _, label, stats, _ = cv2.connectedComponentsWithStats((~back).astype(np.uint8))
        body = self.body = label == 1 + stats[1:, 4].argmax()
        lit = body & (V > 0.42)

        skin = body & (H > 62) & (H < 130) & (S > 0.35) & (V > 0.3)
        beard = body & (H > 160) & (H < 200) & (S > 0.4) & (V > 0.35) & (y > 440) & (y < 760)
        hair = lit & (S > 0.55) & (H <= 62) & (H > np.where(y > 525, 37, 26)) & ~EYE_BOX & (y < 700) & ~((y > 560) & (x > 592) & (x < 703))
        hair &= (y < 525) | (S > 0.68)  # not buttons, trims or a cream shirt
        _, piece, sizes, _ = cv2.connectedComponentsWithStats(grow(hair, 5).astype(np.uint8))
        hair &= sizes[piece, 4] > 250
        if own_top != "red":
            hair &= y < 548
        eyes = EYE_BOX & (H > 255) & (H < 335) & (S > 0.3) & (V > 0.12)
        blue = body & (H > 195) & (H < 262) & (S > 0.2) & (V > 0.2) & (y > (560 if own_top == "bib" else 690)) & (y < 1010)
        shoes = lit & (y > 893) & ~blue & ~skin
        face = skin & (y < 552)
        legs = skin & (y > 893) & (x > 440) & (x < 800) & ~((y < 897) & ((x < 530) | (x > 750)))
        rest = lit & ~skin & ~hair & ~beard & ~blue & ~shoes & ~EYE_BOX & (y > 530)
        # Snaps and pockets on the trousers go with them.
        _, piece, sizes, _ = cv2.connectedComponentsWithStats(rest.astype(np.uint8))
        to_blue, to_red = away(blue), away(body & ((H < 24) | (H > 340)) & (S > 0.6) & (V > 0.3) & (y > 530) & (y < 893))
        for n in range(1, len(sizes)):
            m = piece == n
            if sizes[n, 4] < 160 and sizes[n, 1] < 610:  # flecks where hair meets the collar
                rest &= ~m
                continue
            if sizes[n, 4] < 900 and to_blue[m].min() < to_red[m].min() and (own_top == "bib" or sizes[n, 1] > 780):
                rest &= ~m
                blue |= m
        if own_top == "bib":  # the straps' silver buttons
            snaps = lit & (S < 0.45) & (y > 638) & (y < 692) & (((x > 594) & (x < 642)) | ((x > 702) & (x < 750)))
            rest &= ~grow(snaps, 5)
            blue |= grow(snaps, 5) & lit
        self.cores = {"head": hair | face | (EYE_BOX & lit), "beard": beard, "top": rest | (skin & ~face & ~legs), "bottoms": blue, "shoes": shoes, "legs": legs}
        far = {k: away(m) for k, m in self.cores.items()}
        near = np.minimum.reduce(list(far.values()))
        core = np.any(list(self.cores.values()), axis=0)
        # Outline goes with whatever it's beside, and with both where two pieces meet.
        self.parts = {}
        for k, m in self.cores.items():
            share = np.where((k == "top") & (y < 640), 1, 8)
            part = m | (body & ~core & (far[k] <= near + share) & (far[k] < 24))
            _, piece, sizes, _ = cv2.connectedComponentsWithStats(part.astype(np.uint8))
            self.parts[k] = part & (sizes[piece, 4] > max(60, 0.03 * part.sum()))

        # What's recolored, each with its own shades.
        red = body & ((H < 24) | (H > 340)) & (S > 0.6) & (V > 0.3) & self.cores["top"]
        own = {"red": red, "plaid": self.cores["top"] & ~skin & (H > 8) & (H < 56) & (S > 0.2), "bib": np.zeros_like(red)}[own_top]
        denim = blue & (H > 195) & (H < 262) & (S > 0.2)
        leather = shoes & {"gray": S < 0.42, "canvas": S < 0.21, "brown": (H > 12) & (H < 48) & (S > 0.45)}[own_shoes]
        self.pixels = self.rgb.astype(float)
        self.codes = np.zeros((SIZE, SIZE, 3))
        light = self.pixels @ np.array([0.3, 0.59, 0.11])
        done = np.zeros((SIZE, SIZE), bool)
        self.shades = {}
        for name, code, mask in (("skin", SKIN, skin), ("hair", HAIR, hair), ("beard", BEARD, beard), ("eyes", EYES, eyes), ("top", OWN, own), ("bottoms", OWN, denim), ("shoes", OWN, leather)):
            if mask.sum() < 50:
                continue
            low, mid, high = np.percentile(light[mask], [3, 50, 99])
            tone = np.interp(light, [low, max(mid, low + 1), max(high, mid + 2)], [0, 0.6, 1])
            self.codes[mask] = np.stack([np.full(mask.sum(), code), tone[mask] * 255, np.full(mask.sum(), 255)], -1)
            done |= mask
            by_light = np.argsort(light[mask])
            at = lambda q: self.pixels[mask][by_light[int(q * (len(by_light) - 1))]]
            self.shades[name] = ["#%02x%02x%02x" % tuple(int(v) for v in at(q)) for q in (0.05, 0.5, 0.97)]
            # The soft edge between this color and the outline: part color, part outline.
            way = np.median(self.pixels[mask], axis=0) - OUTLINE
            share = np.clip(((self.pixels - OUTLINE) @ way) / (way @ way), 0, 1)
            off = np.linalg.norm(self.pixels - (OUTLINE + share[..., None] * way), axis=2)
            edge = body & grow(mask, 9) & ~core & ~done & (share < 0.95) & (off < (70 if code != OWN else 45))
            self.codes[edge] = np.stack([np.full(edge.sum(), code), np.full(edge.sum(), 90), share[edge] * 255], -1)
            done |= edge
        # Outline that took on a little of a color beside it, or of the magenta.
        colored = self.codes[..., 0] > 0
        stained = body & ~colored & (V < 0.5) & (grow(colored, 13) | grow(~body, 9))
        self.pixels[colored | stained] = OUTLINE

    def take(self, mask):
        """That part of it: (RGBA, codes)."""
        keep = mask & self.body
        a = np.dstack([self.pixels, np.full((SIZE, SIZE), 255.0)])
        c = self.codes.copy()
        a[~keep], c[~keep] = 0, 0
        return a, c


def behind_arm(a, c, core, hem=None):
    """The piece without the near arm: what the arm hid is what's beside it, mirrored, up to a line of outline down the side."""
    a, c = a.copy(), c.copy()
    gone = grow(ARM, 7) | ((x < side_at[:, None] - 5) & (y < (0 if hem is None else 905)))
    a[gone], c[gone] = 0, 0
    rows = np.where(core.any(axis=1) & (np.arange(SIZE) > 550))[0]
    # Trousers: the arm hides nothing below row 893, and slim ones come in from the hip to where they're seen again.
    last = hem if hem is not None else min(rows.max(), 893)
    seen = np.where(a[897, 440:700, 3] > 0)[0]
    slim = seen[0] + 446 if hem is None and len(seen) else 0
    for r in range(max(rows.min(), 556), last + 1):
        there = np.where(a[r, 470:700, 3] > 0)[0]
        if not len(there):
            continue
        edge = there[0] + 470
        left = int(round(max(side_at[r], np.interp(r, [760, 893], [side_at[760], slim]) if slim else 0)))
        # A skirt or a coat may be wider than the farmer's side: then its own edge stays.
        if edge <= left + 2:
            continue
        for col in range(left, edge):
            m = min(2 * edge - col, edge + 60)
            while m > edge and a[r, m, 3] == 0:
                m -= 1
            a[r, col], c[r, col] = a[r, m], c[r, m]
        a[r, left - 6 : left + 7] = (*OUTLINE, 255)
        c[r, left - 6 : left + 7] = 0
    return a, c


def tidy(a, c):
    """Without the threads that hang off its outline."""
    a, c = a.copy(), c.copy()
    gone = cv2.morphologyEx((a[..., 3] > 0).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8)) == 0
    a[gone], c[gone] = 0, 0
    return a, c


def cut_edge(a, c, mask):
    """A piece cut through color gets a line of outline there."""
    keep = mask & (a[..., 3] > 0)
    a2, c2 = a.copy(), c.copy()
    a2[~keep], c2[~keep] = 0, 0
    cut = keep & ~(cv2.erode(keep.astype(np.uint8), np.ones((13, 13), np.uint8)) > 0) & grow((a[..., 3] > 0) & ~keep, 13)
    a2[cut, :3], c2[cut] = OUTLINE, 0
    return a2, c2


tables = {}


def write(slot, name, pieces):
    """The pieces' crops side by side, and where they go."""
    folder = OUT / slot
    folder.mkdir(parents=True, exist_ok=True)
    crops, places, at = [], {}, 0
    for key, (a, c) in pieces.items():
        ys, xs = np.where(a[..., 3] > 0)
        box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        crops.append((a[box], c[box]))
        high, wide = a[box].shape[:2]
        places[key] = (at, int(xs.min()) + CORNER[0], int(ys.min()) + CORNER[1], wide, high)
        at += wide
    tall = max(a.shape[0] for a, _ in crops)
    pad = lambda z: np.pad(z, ((0, tall - z.shape[0]), (0, 0), (0, 0)))
    for n, end in ((0, ""), (1, "-parts")):
        sheet = np.hstack([pad(c[n]) for c in crops]).round().clip(0, 255).astype(np.uint8)
        # Lossless: the parts are numbers, and a color a shade off would show.
        Image.fromarray(sheet).save(folder / f"{name}{end}.webp", "WEBP", lossless=True, quality=100, method=6)
    tables[f"{slot}/{name}"] = (at, tall, places)


base = Look("farmer.png", own_top="bib", own_shoes="brown")
plaid = Look("clothes/plaid-jeans.png", own_top="plaid", own_shoes="brown")
bob = Look("clothes/bob-shirt-jeans-sneakers.png", own_shoes="canvas")
people = {n: Look(f"people/{n}.png") for n in ("gill", "rocky", "petunia", "walter", "marnie", "brewce", "daisy", "lola", "bonnie", "paige", "buddy")}


# --- Heads: hair and face, with no eyes. Behind a beard, the farmer's own chin. ---
smooth_a, smooth_c = base.take(base.parts["head"])
HEADS = {"tousled": base, "bob": bob, "short": people["gill"], "wild": people["rocky"], "braids": people["petunia"], "ponytail": people["marnie"], "shaggy": people["brewce"], "wavy": people["daisy"], "curls": people["lola"], "updo": people["bonnie"], "bun": people["paige"], "short-curls": people["buddy"]}
for name, look in HEADS.items():
    a, c = look.take(look.parts["head"])
    if look.cores["beard"].any():
        chin = grow(look.cores["beard"], 25) & (y > 430) & (x > 545) & (c[..., 0] != HAIR)
        a[chin], c[chin] = smooth_a[chin], smooth_c[chin]
    # The same smile for everyone.
    face = (x > 600) & (y > 470) & (y < 535) & (c[..., 0] == SKIN) | ((x > 670) & (x < 745) & (y > 480) & (y < 520))
    face &= ~grow(c[..., 0] == HAIR, 9) & (smooth_c[..., 0] != HAIR) & (smooth_a[..., 3] > 0)
    a[face], c[face] = smooth_a[face], smooth_c[face]
    # Shut eyes' skin, where the eyes will go.
    wipe = EYE_BOX & (a[..., 3] > 0) & (c[..., 0] != HAIR) & (x < 757)
    solid = wipe & ~((c[..., 0] == SKIN) & (c[..., 2] > 200))
    solid = grow(solid, 3) & wipe
    a[solid, :3], c[solid] = OUTLINE, (SKIN, 0.6 * 255, 255)
    write("haircut", name, {"head": (a, c)})

# --- Eyes, and the lids of shut ones: their upper lashes, twice so they're thick enough to see when small. ---
lids = grow(EYE_BOX & base.body & (base.codes[..., 0] != SKIN), 3) & EYE_BOX & (x < 755)
eyes_a, eyes_c = base.take(lids)
shut_a, shut_c = np.zeros_like(eyes_a), np.zeros_like(eyes_c)
for left, right, down in ((625, 690, 34), (722, 755, 30)):
    lash = lids & (base.codes[..., 0] == 0) & (base.rgb.max(axis=2) < 110) & (x >= left) & (x < right) & (y < 420)
    for step in (down, down - 7):
        shut_a[np.roll(lash, step, axis=0)] = (*OUTLINE, 255)
# --- Legs, for whatever doesn't cover them: the ankles under Petunia's skirt, carried on up and down. ---
leg = people["petunia"]
la, lc = leg.take(leg.parts["legs"])
legs_a, legs_c = np.zeros_like(la), np.zeros_like(lc)
widths = {r: int((lc[r, :, 0] == SKIN).sum()) for r in range(900, 1000)}
rows = [r for r in widths if widths[r] > 0.8 * max(widths.values())]
ankle = rows[len(rows) // 2]
for r in range(860, 1012):
    legs_a[r], legs_c[r] = la[ankle], lc[ankle]
# Under long trousers, only what shows above a low shoe.
ankles_a, ankles_c = legs_a.copy(), legs_c.copy()
ankles_a[:988], ankles_c[:988] = 0, 0
# And the neck, in the chin's shade, for a collar that was drawn under a beard or longer hair.
neck_a, neck_c = np.zeros_like(la), np.zeros_like(lc)
under = np.zeros((SIZE, SIZE), np.uint8)
cv2.fillPoly(under, [np.array([(535, 500), (715, 500), (712, 575), (665, 612), (600, 592), (540, 562)], np.int32)], 255)
neck_a[under > 0] = (*OUTLINE, 255)
neck_c[cv2.erode(under, np.ones((21, 21), np.uint8)) > 0] = (SKIN, 0.3 * 255, 255)
write("body", "farmer", {"neck": (neck_a, neck_c), "legs": (legs_a, legs_c), "ankles": (ankles_a, ankles_c), "eyes": (eyes_a, eyes_c), "lids": (shut_a, shut_c)})

# --- Beards ---
for name, look in {"fisherman": people["gill"], "full": people["walter"], "scruffy": people["brewce"], "trimmed": people["buddy"]}.items():
    mask = look.parts["beard"].astype(np.uint8)
    inside = cv2.floodFill(np.pad(mask, 1), None, (0, 0), 2)[1][1:-1, 1:-1] == 0  # the lips
    a, c = look.take((mask > 0) | inside)
    write("beard", name, {"beard": (a, c)})

# --- Tops: the body without the near arm, the arm at rest as painted, and its two pieces. ---
TOPS = {"plaid-shirt": plaid, "plain-shirt": bob, "raincoat": people["gill"], "tweed-waistcoat": people["rocky"], "garden-apron": people["petunia"], "work-vest": people["walter"], "explorers-vest": people["marnie"], "wizards-coat": people["brewce"], "farm-vest": people["daisy"], "dealers-waistcoat": people["lola"], "embroidered-vest": people["bonnie"], "cardigan": people["paige"], "captains-waistcoat": people["buddy"]}
GREEN_ICON = ("#8a7a68", "#cdbfae", "#efe6da")
shown = {}
for name, look in TOPS.items():
    a, c = look.take(look.parts["top"])
    if name == "plain-shirt":  # the bob's ends
        ends = (y < 566) & ((x < 533) | (x > 712))
        a[ends], c[ends] = 0, 0
        a, c = tidy(a, c)
    core = look.cores["top"] & ~ARM & (x > 520) & (x < 740)
    hems = np.where(core[:, 560:600].any(axis=1))[0]
    bare = behind_arm(a, c, look.cores["top"], hem=int(hems.max()))
    # A puffy sleeve is wider than the arm it was cut by.
    wide = (x < side_at[:, None] - 5) & (y < 905)
    arm = grow(ARM, 7) | wide
    rest = (np.where(arm[..., None], a, 0), np.where(arm[..., None], c, 0))
    write("top", name, {"bare": bare, "arm": rest, "sleeve": cut_edge(a, c, SLEEVE | (wide & (y < 735))), "forearm": cut_edge(a, c, FOREARM | (wide & (y >= 735)))})
    shown[f"top/{name}"] = look.shades["top"]

# --- Bottoms: carried on up under any top, and behind the arm. ---
BOTTOMS = {"overalls": base, "jeans": plaid, "trousers": people["gill"], "tweed-trousers": people["rocky"], "garden-skirt": people["petunia"], "patched-trousers": people["walter"], "cargo-trousers": people["marnie"], "wizards-trousers": people["brewce"], "riding-trousers": people["daisy"], "slim-trousers": people["lola"], "long-skirt": people["bonnie"], "pleated-skirt": people["paige"], "smart-trousers": people["buddy"]}
for name, look in BOTTOMS.items():
    a, c = look.take(look.parts["bottoms"])
    if name != "overalls":
        solid = c[..., 0] == OWN
        # The hem that was over it is outline and shadow: each column goes up from where its own cloth has begun.
        begun = np.lib.stride_tricks.sliding_window_view(solid, 9, axis=0).all(axis=-1)
        first = int(np.median([np.argmax(begun[:, k]) for k in range(530, 740) if begun[:, k].any()]))
        starts = np.zeros(SIZE, int)
        for k in range(SIZE):
            if not a[first : first + 30, k, 3].any():
                a[: first + 8, k], c[: first + 8, k] = 0, 0
                continue
            starts[k] = int(np.argmax(begun[:, k])) + 4 if begun[700 : first + 60, k].any() else first + 12
        starts = cv2.dilate(starts.astype(np.float32)[None], np.ones((1, 15)))[0].astype(int) * (starts > 0)
        at = np.where(starts > 0)[0]
        row_a, row_c = a[starts[at], at], c[starts[at], at]
        # Even cloth from there up: specks of outline that aren't a gap would be stripes.
        cloth = np.zeros(SIZE, bool)
        cloth[at] = row_c[:, 0] == OWN
        closed = cv2.morphologyEx(cloth.astype(np.uint8)[None], cv2.MORPH_CLOSE, np.ones((1, 25), np.uint8))[0] > 0
        tones = np.full(SIZE, np.nan)
        tones[at] = np.where(row_c[:, 0] == OWN, row_c[:, 1], np.nan)
        for k, pixel, code in zip(at, row_a, row_c):
            if closed[k]:
                pixel, code = (*OUTLINE, 255), (OWN, np.nanmedian(tones[max(k - 14, 0) : k + 15]), 255)
            a[700 : starts[k], k], c[700 : starts[k], k] = pixel, code
            a[:700, k], c[:700, k] = 0, 0
    bare = behind_arm(a, c, look.cores["bottoms"] | (a[..., 3] > 0))
    if name == "overalls":  # the shirt shows through the armhole
        hole = look.cores["top"] & (x > 520) & (x < 590) & (y > 600) & (y < 745)
        edge = np.where(hole.any(axis=1), SIZE - 1 - np.argmax(hole[:, ::-1], axis=1), 0)
        gone = x <= edge[:, None]
        bare[0][gone], bare[1][gone] = 0, 0
    write("bottoms", name, {"bottoms": tidy(*bare)})
    shown[f"bottoms/{name}"] = look.shades["bottoms"]

# --- Shoes ---
SHOES = {"boots": base, "sneakers": bob, "rubber-boots": people["gill"], "lace-ups": people["rocky"], "clogs": people["petunia"], "work-boots": people["walter"], "buckled-boots": people["marnie"], "curly-shoes": people["brewce"], "riding-boots": people["daisy"], "heels": people["lola"], "buckled-shoes": people["bonnie"], "ankle-boots": people["paige"], "polished-shoes": people["buddy"]}
for name, look in SHOES.items():
    # Not the specks of cuff above them.
    _, piece, sizes, _ = cv2.connectedComponentsWithStats(look.cores["shoes"].astype(np.uint8))
    a, c = tidy(*look.take(look.parts["shoes"] & grow(look.cores["shoes"] & (sizes[piece, 4] > 400), 35)))
    write("shoes", name, {"shoes": (a, c)})
    shown[f"shoes/{name}"] = look.shades["shoes"]

(ROOT / "src" / "avatarPieces.ts").write_text(
    "// Written by scripts/make-avatar.py: the size of each thing's sheet, and for each of its pieces where it is on the sheet, then where it\n"
    "// goes on the avatar's frame, its width and its height.\n\n"
    "export type Piece = readonly [sheet: number, x: number, y: number, width: number, height: number];\n"
    "export const PIECES: Record<string, { width: number; height: number; pieces: Record<string, Piece> }> = {\n"
    + "\n".join(f'  "{k}": {{ width: {w}, height: {h}, pieces: {{ {", ".join(f"{p}: [{", ".join(map(str, v))}]" for p, v in places.items())} }} }},' for k, (w, h, places) in tables.items())
    + "\n};\n"
)
size = sum(f.stat().st_size for f in OUT.rglob("*.webp"))
print(len(tables), "things,", size // 1024, "KB")
print({k: v for k, v in shown.items() if k.split("/")[1] in ("plaid-shirt", "overalls", "jeans", "boots")})
