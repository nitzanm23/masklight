"""Regions on a photo, and the masks that say how much a layer changes each pixel.

HaarLine had one kind of region, a rectangle, and a mask of True or False. MaskLight adds
ellipses and a soft edge, so a mask here holds a weight from 0 to 1 for every pixel: 1 takes the
effect fully, 0 keeps the pixel as it was, and the values in between blend the two. With no soft
edge the weights are only 0 and 1, which gives exactly HaarLine's hard cut.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

import numpy as np
import numpy.typing as npt

Weights = npt.NDArray[np.float32]
Shape = Literal["rectangle", "ellipse"]
Area = Literal["everywhere", "inside", "outside"]

SHAPES: tuple[Shape, ...] = ("rectangle", "ellipse")
AREAS: tuple[Area, ...] = ("everywhere", "inside", "outside")


@dataclass(frozen=True)
class Region:
    """A rectangle or an ellipse in pixels of the original photo.

    x and y are the top left corner of the box around the shape. feather is the width of the
    soft edge in pixels, measured inward from the outline, so the region never grows past the
    box it was drawn as.
    """

    id: str
    shape: Shape
    x: float
    y: float
    width: float
    height: float
    feather: float = 0.0

    def scaled(self, factor: float) -> Region:
        """The same region on a copy of the photo that is factor times the size."""
        return Region(
            self.id,
            self.shape,
            self.x * factor,
            self.y * factor,
            self.width * factor,
            self.height * factor,
            self.feather * factor,
        )


def region_weights(height: int, width: int, region: Region) -> Weights:
    """The weight of every pixel for one region: 1 inside, 0 outside, a ramp across the edge.

    Only the box around the region is computed, which keeps a small region cheap on a big
    photo. Each pixel is measured at its center, so a pixel counts as inside when its center is.
    """
    weights = np.zeros((height, width), dtype=np.float32)
    left = max(0, int(np.floor(region.x)))
    top = max(0, int(np.floor(region.y)))
    right = min(width, int(np.ceil(region.x + region.width)))
    bottom = min(height, int(np.ceil(region.y + region.height)))
    if left >= right or top >= bottom or region.width <= 0 or region.height <= 0:
        return weights
    ys = np.arange(top, bottom, dtype=np.float32)[:, None] + 0.5
    xs = np.arange(left, right, dtype=np.float32)[None, :] + 0.5
    if region.shape == "rectangle":
        # How far each pixel is from the nearest side, in pixels. xs is one row and ys one
        # column, so NumPy spreads the two across the whole box.
        across = np.minimum(xs - region.x, region.x + region.width - xs)
        down = np.minimum(ys - region.y, region.y + region.height - ys)
        inside = np.minimum(across, down)
    else:
        # For an ellipse, (dx / rx)^2 + (dy / ry)^2 is below 1 inside and above 1 outside.
        # Its square root, taken away from 1 and multiplied by the smaller radius, gives a
        # distance from the outline in pixels that is exact on the short axis and close enough
        # on the long one for a soft edge.
        rx, ry = region.width / 2, region.height / 2
        cx, cy = region.x + rx, region.y + ry
        radius = np.sqrt(((xs - cx) / rx) ** 2 + ((ys - cy) / ry) ** 2)
        inside = (1 - radius) * min(rx, ry)
    if region.feather > 0:
        ramp = np.clip(inside / region.feather, 0, 1)
    else:
        ramp = (inside > 0).astype(np.float32)
    weights[top:bottom, left:right] = ramp
    return weights


def target_weights(
    height: int, width: int, regions: Sequence[Region], area: Area
) -> Weights | None:
    """The weights for a layer: every pixel, inside the regions, or outside them.

    Where regions overlap, a pixel takes the strongest weight. Returns None when the area needs
    regions and there are none, so the renderer can skip the layer instead of failing.
    """
    if area not in AREAS:
        raise ValueError('The area is "everywhere", "inside" or "outside".')
    if area == "everywhere":
        return np.ones((height, width), dtype=np.float32)
    if not regions:
        return None
    union = np.zeros((height, width), dtype=np.float32)
    for region in regions:
        np.maximum(union, region_weights(height, width, region), out=union)
    if area == "inside":
        return union
    outside: Weights = 1 - union
    return outside
