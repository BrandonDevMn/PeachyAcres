"""Shared by make-dice.py and make-solitaire.py: painted pictures cut out of their magenta (docs/ux/art.md)."""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


def cut_out(path: Path, holes: bool = False) -> Image.Image:
    """The magenta reachable from the edges goes; purple inside a picture stays. The pinkish rim takes the outline's colour.
    With `holes`, magenta shut in by a picture (a lantern's handle) goes too: only for a sheet with nothing purple in it."""
    rgb = np.array(Image.open(path).convert("RGB")).astype(int)
    pink = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
    areas, _ = ndimage.label(pink > 60)
    edge = np.unique(np.concatenate([areas[0], areas[-1], areas[:, 0], areas[:, -1]]))
    away = np.isin(areas, edge[edge > 0])
    if holes:
        away |= pink > 150
    inside = ~ndimage.binary_dilation(away, iterations=3)
    nearest = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    clean = rgb[nearest[0], nearest[1]]
    alpha = np.where(ndimage.binary_dilation(away), 0, 255)
    return Image.fromarray(np.dstack([clean, alpha]).astype(np.uint8))


def shrink(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return image.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
