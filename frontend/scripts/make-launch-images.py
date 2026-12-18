#!/usr/bin/env python3
"""Builds the iOS launch pictures (docs/specs/014-ux-polish.md rule 7) into frontend/public/launch.

Run from the repo root:  python3 frontend/scripts/make-launch-images.py
Needs: pip install opencv-python-headless numpy

Peach (#c4552f) with the app icon (public/icon-512.png) in the middle, one picture per iPhone
screen size. index.html links each one with a media query; a test checks they agree.
"""

from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
ICON = ROOT / "public" / "icon-512.png"
OUT = ROOT / "public" / "launch"
PEACH = (0x2F, 0x55, 0xC4)  # BGR of #c4552f

# (CSS width, CSS height, pixel ratio) for iPhones in portrait.
SCREENS = [
    (440, 956, 3),  # 16 Pro Max, 17 Pro Max
    (420, 912, 3),  # Air
    (402, 874, 3),  # 16 Pro, 17, 17 Pro
    (430, 932, 3),  # 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
    (393, 852, 3),  # 14 Pro, 15, 15 Pro, 16
    (428, 926, 3),  # 12 Pro Max, 13 Pro Max, 14 Plus
    (390, 844, 3),  # 12, 13, 14
    (375, 812, 3),  # X, XS, 11 Pro, 12 mini, 13 mini
    (414, 896, 2),  # XR, 11
    (375, 667, 2),  # SE
]


def rounded_mask(size: int, radius: int) -> np.ndarray:
    mask = np.zeros((size, size), np.uint8)
    cv2.rectangle(mask, (radius, 0), (size - radius, size), 255, -1)
    cv2.rectangle(mask, (0, radius), (size, size - radius), 255, -1)
    for cx, cy in ((radius, radius), (size - radius, radius), (radius, size - radius), (size - radius, size - radius)):
        cv2.circle(mask, (cx, cy), radius, 255, -1, lineType=cv2.LINE_AA)
    return mask


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    icon_src = cv2.imread(str(ICON), cv2.IMREAD_COLOR)
    for w, h, ratio in SCREENS:
        pw, ph = w * ratio, h * ratio
        img = np.zeros((ph, pw, 3), np.uint8)
        img[:] = PEACH
        size = 112 * ratio  # same 112 point icon as the loading screen
        icon = cv2.resize(icon_src, (size, size), interpolation=cv2.INTER_AREA)
        alpha = rounded_mask(size, int(size * 0.22))[..., None] / 255.0
        x, y = (pw - size) // 2, int(ph * 0.42) - size // 2
        region = img[y : y + size, x : x + size]
        img[y : y + size, x : x + size] = (icon * alpha + region * (1 - alpha)).astype(np.uint8)
        cv2.imwrite(str(OUT / f"launch-{pw}x{ph}.png"), img, [cv2.IMWRITE_PNG_COMPRESSION, 9])


if __name__ == "__main__":
    main()
