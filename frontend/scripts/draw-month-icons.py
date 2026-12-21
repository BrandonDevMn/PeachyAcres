#!/usr/bin/env python3
"""Draws the four month icons, an old spec (see git history): Sprong a pink blossom, Soomer a sun,
Fumble an orange leaf, Winturr a snowflake. 48 x 48 pixel art, hard edges, dark outline.

Run from the repo root:  python3 frontend/scripts/draw-month-icons.py frontend/art/pixel
then python3 frontend/scripts/make-pixel-icons.py. Hand-made art in art/pixel can replace them."""
import sys
import numpy as np
from PIL import Image, ImageDraw

G = 48
yy, xx = np.mgrid[0:G, 0:G]


def ring(mask):
    d = np.zeros_like(mask)
    for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)]:
        d |= np.roll(np.roll(mask, dy, 0), dx, 1)
    return d & ~mask


def disc(cx, cy, r):
    return (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r


def poly(points):
    img = Image.new("1", (G, G))
    ImageDraw.Draw(img).polygon(points, fill=1)
    return np.array(img, bool)


def shade(rgba, mask, light, mid, dark):
    """Light from the top left: three bands across the shape."""
    ys, xs = np.nonzero(mask)
    cy, cx = ys.mean(), xs.mean()
    t = ((yy - cy) + (xx - cx)) / 28
    for band, col in [(t < -0.3, light), ((t >= -0.3) & (t < 0.3), mid), (t >= 0.3, dark)]:
        rgba[mask & band] = (*col, 255)


def save(rgba, out, name):
    Image.fromarray(rgba, "RGBA").save(f"{out}/{name}.png")


def blossom(out):
    rgba = np.zeros((G, G, 4), np.uint8)
    petals = np.zeros((G, G), bool)
    seams = np.zeros((G, G), bool)
    for a in range(5):
        ang = -np.pi / 2 + a * 2 * np.pi / 5
        petal = disc(23.5 + 12.5 * np.cos(ang), 24.5 + 12.5 * np.sin(ang), 8.6)
        seams |= petals & ring(petal)  # where a petal's edge crosses the ones before it
        petals |= petal
    shade(rgba, petals, (255, 200, 225), (245, 140, 185), (215, 90, 145))
    rgba[seams & ~disc(23.5, 24.5, 6)] = (175, 60, 115, 255)
    centre = disc(23.5, 24.5, 5.5)
    rgba[centre] = (250, 205, 70, 255)
    rgba[centre & disc(22, 23, 2)] = (255, 245, 180, 255)
    rgba[ring(petals | centre)] = (130, 40, 85, 255)
    save(rgba, out, "month-sprong")


def sun(out):
    rgba = np.zeros((G, G, 4), np.uint8)
    rays = np.zeros((G, G), bool)
    for a in range(8):
        ang = a * np.pi / 4
        c, s = np.cos(ang), np.sin(ang)
        tip = (23.5 + 21 * c, 23.5 + 21 * s)
        side = (-s * 4.5, c * 4.5)
        base = (23.5 + 12 * c, 23.5 + 12 * s)
        rays |= poly([tip, (base[0] + side[0], base[1] + side[1]), (base[0] - side[0], base[1] - side[1])])
    body = disc(23.5, 23.5, 12)
    rgba[rays & ~body] = (250, 160, 40, 255)
    shade(rgba, body, (255, 240, 120), (252, 205, 60), (240, 165, 40))
    rgba[disc(19, 19, 2.2)] = (255, 252, 220, 255)
    rgba[ring(rays | body)] = (140, 70, 20, 255)
    save(rgba, out, "month-soomer")


def leaf(out):
    rgba = np.zeros((G, G, 4), np.uint8)
    # A leaf leaning right: two arcs meeting at the tips.
    u = (xx - 23.5 + (yy - 23.5)) / np.sqrt(2)  # along the leaf
    v = (xx - 23.5 - (yy - 23.5)) / np.sqrt(2)  # across
    body = (np.abs(u) <= 18) & (np.abs(v) <= 11 * np.sqrt(np.clip(1 - (u / 18) ** 2, 0, 1)))
    shade(rgba, body, (252, 175, 70), (235, 120, 35), (190, 75, 25))
    vein = body & (np.abs(v) < 0.8) & (u > -16)
    rgba[vein] = (150, 60, 20, 255)
    stem = (np.abs(v) < 1.2) & (u >= 18) & (u <= 23)
    rgba[stem] = (110, 60, 25, 255)
    rgba[ring(body | stem)] = (100, 40, 15, 255)
    save(rgba, out, "month-fumble")


def snowflake(out):
    rgba = np.zeros((G, G, 4), np.uint8)
    flake = disc(23.5, 23.5, 4.5)
    for a in range(6):
        ang = a * np.pi / 3 - np.pi / 2
        c, s = np.cos(ang), np.sin(ang)
        along = (xx - 23.5) * c + (yy - 23.5) * s
        across = -(xx - 23.5) * s + (yy - 23.5) * c
        flake |= (np.abs(across) <= 1.6) & (along >= 0) & (along <= 20)
        for at in (9, 15):
            for side in (1, -1):
                ang2 = ang + side * np.pi / 3
                c2, s2 = np.cos(ang2), np.sin(ang2)
                bx, by = 23.5 + at * c, 23.5 + at * s
                a2 = (xx - bx) * c2 + (yy - by) * s2
                x2 = -(xx - bx) * s2 + (yy - by) * c2
                flake |= (np.abs(x2) <= 1.4) & (a2 >= 0) & (a2 <= (6 if at == 9 else 4.5))
    shade(rgba, flake, (245, 252, 255), (200, 230, 250), (150, 200, 240))
    rgba[ring(flake)] = (40, 80, 140, 255)
    save(rgba, out, "month-winturr")


if __name__ == "__main__":
    target = sys.argv[1]
    blossom(target)
    sun(target)
    leaf(target)
    snowflake(target)
