#!/usr/bin/env python3
"""Builds the Peachy Acres app icons in frontend/public from the user's pixel-art peach.

Run from the repo root:  python3 frontend/scripts/make-icons.py
Needs: pip install opencv-python-headless numpy

Source: frontend/art/peach-icon-source.png (1254 x 1254, the user's art, 2026-12-18). It is a
rounded square on black. iOS and Android round the corners themselves, so this script crops to
the square, paints the black corners with the background next to them, and writes full-bleed
squares. Keep the file names and sizes: tests/mobile-pwa/icons.test.ts checks them.
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "art" / "peach-icon-source.png"
OUT = ROOT / "public"

# The rounded square sits at about x 54-1197, y 48-1203 in the source. Crop just inside it.
CROP = (60, 60, 1192, 1192)  # left, top, right, bottom


def square_art() -> np.ndarray:
    img = cv2.imread(str(SOURCE), cv2.IMREAD_COLOR)
    left, top, right, bottom = CROP
    img = img[top:bottom, left:right].copy()
    h, w = img.shape[:2]

    # The black outside the rounded corners, found by flood fill from each corner.
    dark = (img.astype(int).sum(axis=2) < 400).astype(np.uint8)
    corners = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if dark[y, x]:
            cv2.floodFill(dark, corners, (x, y), 2)
    mask = cv2.dilate((dark == 2).astype(np.uint8), np.ones((19, 19), np.uint8))

    # The background bands run sideways, so fill each corner pixel from the nearest clean pixel
    # in the same row, on the side toward the middle.
    for y in range(h):
        row = mask[y]
        if not row.any():
            continue
        clean = np.flatnonzero(row == 0)
        if clean.size == 0:
            continue
        for x in np.flatnonzero(row):
            img[y, x] = img[y, clean[0]] if x < clean[0] else img[y, clean[-1]]
    return img


def save(img: np.ndarray, size: int, name: str) -> None:
    small = cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA)
    cv2.imwrite(str(OUT / name), small)


def maskable(img: np.ndarray) -> np.ndarray:
    # Android may crop a maskable icon to a circle of 80% of its width, so shrink the art to 75%
    # and set it, with soft edges, on a background made from the art's own left edge column.
    size = img.shape[0]
    inner = int(size * 0.75)
    pad = (size - inner) // 2
    edge = img[:, 40:41].astype(np.float32)
    canvas = np.repeat(edge, size, axis=1)
    small = cv2.resize(img, (inner, inner), interpolation=cv2.INTER_AREA).astype(np.float32)
    feather = 24
    alpha = np.zeros((inner, inner), np.float32)
    alpha[feather:-feather, feather:-feather] = 1
    alpha = cv2.GaussianBlur(alpha, (0, 0), feather / 2)[..., None]
    region = canvas[pad : pad + inner, pad : pad + inner]
    canvas[pad : pad + inner, pad : pad + inner] = small * alpha + region * (1 - alpha)
    return canvas.clip(0, 255).astype(np.uint8)


def main() -> None:
    art = square_art()
    save(art, 180, "apple-touch-icon.png")
    save(art, 192, "icon-192.png")
    save(art, 512, "icon-512.png")
    save(maskable(art), 512, "icon-512-maskable.png")


if __name__ == "__main__":
    main()
