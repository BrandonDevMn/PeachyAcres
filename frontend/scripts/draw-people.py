#!/usr/bin/env python3
"""Draws the people of Peachyville as 48 x 48 pixel portraits into art/pixel: Gill McReel, the
fish buyer (docs/specs/023-gill-mcreel.md), a jolly, bearded old angler in a yellow sou'wester with
a fish peeking over his shoulder; and Rocky McPebble, the jewel merchant (spec 026).

Run from the repo root:  python3 frontend/scripts/draw-people.py
then python3 frontend/scripts/make-pixel-icons.py. Hand-made art can replace it."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

PIXEL = Path(__file__).resolve().parent.parent / "art" / "pixel"
INK = (52, 36, 28)
yy, xx = np.mgrid[0:48, 0:48]


def ring(mask):
    """The pixels just outside a shape (no wrapping round the picture's edges)."""
    p = np.pad(mask, 1)
    d = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return d & ~mask


def ellipse(cx, cy, rx, ry):
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1


def poly(points):
    img = Image.new("1", (48, 48))
    ImageDraw.Draw(img).polygon(points, fill=1)
    return np.array(img, bool)


def tile():
    r = 9
    inside = np.ones((48, 48), bool)
    for cx, cy in [(r, r), (47 - r, r), (r, 47 - r), (47 - r, 47 - r)]:
        corner = ((xx < r) if cx == r else (xx > 47 - r)) & ((yy < r) if cy == r else (yy > 47 - r))
        inside &= ~corner | ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r)
    return inside


def gill():
    rgba = np.zeros((48, 48, 4), np.uint8)
    inside = tile()
    rgba[inside] = (120, 186, 214, 255)                    # sea-blue backdrop
    rgba[inside & (yy > 38)] = (92, 150, 180, 255)
    # Coat: a blue fisherman's jacket.
    coat = ellipse(24, 50, 20, 14) & inside
    rgba[coat] = (46, 84, 140, 255)
    # A fish peeking over his right shoulder.
    fish = ellipse(38, 33, 7, 3.2) | poly([(31, 33), (27, 29), (27, 37)])
    rgba[fish] = (108, 134, 76, 255)
    rgba[fish & (yy >= 33)] = (226, 216, 190, 255)
    rgba[33, 42] = (20, 20, 20, 255)
    # Face and beard.
    face = ellipse(24, 25, 10, 11)
    rgba[face] = (240, 196, 160, 255)
    beard = (ellipse(24, 31, 12, 10) & (yy >= 27)) | ellipse(24, 38, 7, 5)
    rgba[beard] = (236, 236, 232, 255)
    rgba[beard & ((xx + yy) % 5 == 0)] = (206, 206, 204, 255)
    # Big grin inside the beard.
    mouth = ellipse(24, 30, 4.5, 2) & (yy >= 30)
    rgba[mouth] = (150, 50, 50, 255)
    rgba[30, 21:28] = (255, 255, 255, 255)
    # Rosy cheeks and nose, happy squinting eyes, bushy brows.
    rgba[ellipse(17, 26, 2, 1.4)] = (240, 150, 140, 255)
    rgba[ellipse(31, 26, 2, 1.4)] = (240, 150, 140, 255)
    rgba[ellipse(24, 25, 2.2, 2)] = (230, 120, 110, 255)
    for x0 in (18, 27):
        rgba[22, x0:x0 + 3] = (60, 40, 30, 255)
        rgba[21, x0 - 1] = rgba[21, x0 + 3] = (60, 40, 30, 255)
        rgba[19, x0 - 1:x0 + 4] = (220, 220, 220, 255)
    # The yellow sou'wester hat with its wide back brim.
    hat = (ellipse(24, 15, 12, 8) & (yy <= 17)) | poly([(9, 17), (39, 17), (42, 20), (6, 20)])
    rgba[hat] = (250, 200, 50, 255)
    rgba[hat & (yy <= 11)] = (255, 220, 100, 255)
    rgba[19:21, 6:43][hat[19:21, 6:43]] = (220, 160, 30, 255)
    figure = face | beard | hat | coat | fish
    rgba[ring(figure) & inside] = (*INK, 255)
    rgba[ring(inside)] = (0, 0, 0, 0)
    Image.fromarray(rgba, "RGBA").save(PIXEL / "person-gill.png")


def rocky():
    """Rocky McPebble (spec 026): wild grey hair, round glasses, a magnifying glass, and Gerald the
    pebble (with a tiny smile) in his palm."""
    rgba = np.zeros((48, 48, 4), np.uint8)
    inside = tile()
    rgba[inside] = (186, 164, 130, 255)                   # sandstone backdrop
    rgba[inside & (yy > 38)] = (160, 138, 104, 255)
    coat = ellipse(24, 50, 20, 14) & inside
    rgba[coat] = (122, 92, 58, 255)                       # field jacket
    rgba[coat & (np.abs(xx - 24) <= 1)] = (90, 66, 40, 255)
    hair = ellipse(24, 15, 15, 10) | ellipse(10, 20, 5, 6) | ellipse(38, 20, 5, 6)
    for x0 in range(10, 40, 5):
        hair |= poly([(x0, 10), (x0 + 3, 2 + (x0 % 3)), (x0 + 5, 10)])
    rgba[hair] = (214, 214, 220, 255)
    face = ellipse(24, 24, 10, 11)
    rgba[face] = (240, 200, 166, 255)
    # Round glasses with big eyes behind them.
    for cx in (19, 29):
        lens = ellipse(cx, 23, 4, 4)
        rgba[lens] = (230, 244, 250, 255)
        rgba[ring(lens)] = (60, 50, 46, 255)
        rgba[22:24, cx - 1:cx + 1] = (40, 30, 30, 255)
    rgba[23, 23:26] = (60, 50, 46, 255)
    # A huge excited grin.
    grin = ellipse(24, 30, 5, 2.5) & (yy >= 30)
    rgba[grin] = (150, 50, 50, 255)
    rgba[30, 20:29] = (255, 255, 255, 255)
    rgba[ellipse(15, 28, 1.6, 1.2)] = (240, 150, 140, 255)
    rgba[ellipse(33, 28, 1.6, 1.2)] = (240, 150, 140, 255)
    # Magnifying glass held up on the right.
    lens = ellipse(39, 32, 5, 5)
    rgba[poly([(35, 36), (37, 38), (31, 45), (29, 43)])] = (110, 70, 40, 255)
    rgba[lens] = (200, 236, 250, 255)
    rgba[ring(lens)] = (200, 160, 60, 255)
    rgba[30, 37:39] = (255, 255, 255, 255)
    # Gerald the pebble, in his left hand.
    hand = ellipse(11, 41, 5, 3)
    rgba[hand] = (240, 200, 166, 255)
    gerald = ellipse(11, 37, 4, 3)
    rgba[gerald] = (150, 148, 142, 255)
    rgba[36, 10] = rgba[36, 12] = (30, 30, 30, 255)
    rgba[38, 10:13] = (30, 30, 30, 255)
    figure = face | hair | coat | lens | hand | gerald
    rgba[ring(figure) & inside & ~(rgba[..., 3] == 0)] = rgba[ring(figure) & inside & ~(rgba[..., 3] == 0)]
    rgba[ring(face | hair | coat | hand | gerald) & inside] = (*INK, 255)
    rgba[ring(inside)] = (0, 0, 0, 0)
    Image.fromarray(rgba, "RGBA").save(PIXEL / "person-rocky.png")


if __name__ == "__main__":
    gill()
    rocky()
