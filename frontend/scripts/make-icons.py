#!/usr/bin/env python3
"""Draws the placeholder Peachy Acres app icons into frontend/public.

Run from the repo root:  python3 frontend/scripts/make-icons.py
Needs: pip install cairocffi

Replace the PNGs in frontend/public with real artwork whenever you have it. Keep the file
names and sizes: tests/mobile-pwa/icons.test.ts checks them.
"""

import math
from pathlib import Path

import cairocffi as cairo

CREAM = (1.0, 0.973, 0.937)  # #fff8ef
PEACH_LIGHT = (1.0, 0.71, 0.54)
PEACH_MID = (0.94, 0.48, 0.30)
PEACH_DARK = (0.80, 0.34, 0.19)
CREASE = (0.77, 0.33, 0.18)  # #c4552f-ish
LEAF = (0.37, 0.56, 0.24)
LEAF_DARK = (0.26, 0.42, 0.17)
STEM = (0.42, 0.27, 0.16)

OUT = Path(__file__).resolve().parent.parent / "public"


def draw(size: int, scale: float, path: Path) -> None:
    surface = cairo.ImageSurface(cairo.FORMAT_RGB24, size, size)
    ctx = cairo.Context(surface)
    ctx.scale(size, size)

    # Opaque cream background. iOS and maskable icons must fill the whole square.
    ctx.set_source_rgb(*CREAM)
    ctx.paint()

    cx, cy = 0.5, 0.56
    r = 0.30 * scale

    # Peach body with a soft highlight.
    grad = cairo.RadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.05)
    grad.add_color_stop_rgb(0.0, *PEACH_LIGHT)
    grad.add_color_stop_rgb(0.55, *PEACH_MID)
    grad.add_color_stop_rgb(1.0, *PEACH_DARK)
    ctx.arc(cx, cy, r, 0, 2 * math.pi)
    ctx.set_source(grad)
    ctx.fill()

    # Crease down the middle of the peach.
    ctx.set_source_rgba(*CREASE, 0.55)
    ctx.set_line_width(0.014 * scale)
    ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.move_to(cx, cy - r * 0.92)
    ctx.curve_to(cx + r * 0.32, cy - r * 0.35, cx + r * 0.32, cy + r * 0.35, cx, cy + r * 0.55)
    ctx.stroke()

    # Stem.
    top = cy - r
    ctx.set_source_rgb(*STEM)
    ctx.set_line_width(0.026 * scale)
    ctx.move_to(cx, top + 0.01 * scale)
    ctx.curve_to(cx, top - 0.03 * scale, cx + 0.01 * scale, top - 0.06 * scale, cx + 0.02 * scale, top - 0.08 * scale)
    ctx.stroke()

    # Leaf growing out of the stem to the right.
    sx, sy = cx + 0.012 * scale, top - 0.045 * scale
    ctx.move_to(sx, sy)
    ctx.curve_to(sx + 0.10 * scale, sy - 0.12 * scale, sx + 0.24 * scale, sy - 0.09 * scale, sx + 0.27 * scale, sy - 0.02 * scale)
    ctx.curve_to(sx + 0.20 * scale, sy + 0.05 * scale, sx + 0.08 * scale, sy + 0.04 * scale, sx, sy)
    ctx.close_path()
    leaf_grad = cairo.LinearGradient(sx, sy, sx + 0.27 * scale, sy)
    leaf_grad.add_color_stop_rgb(0.0, *LEAF_DARK)
    leaf_grad.add_color_stop_rgb(1.0, *LEAF)
    ctx.set_source(leaf_grad)
    ctx.fill()

    surface.write_to_png(str(path))
    print(f"wrote {path.relative_to(OUT.parent.parent)} ({size}x{size})")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    draw(180, 1.0, OUT / "apple-touch-icon.png")
    draw(192, 1.0, OUT / "icon-192.png")
    draw(512, 1.0, OUT / "icon-512.png")
    # Maskable icons keep important art inside the central 80% so any mask shape is safe.
    draw(512, 0.78, OUT / "icon-512-maskable.png")


if __name__ == "__main__":
    main()
