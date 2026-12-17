"""Draw a document's layers onto a photo, from the bottom layer to the top one.

Each layer sees the result of the layers under it, so "pixelate outside the faces" and then
"black and white everywhere" gives a gray photo with a pixelated background. The same function
draws the small preview in the editor and the full-size export: the document is in pixels of
the original photo, and everything is scaled to the size of the image it is given.
"""

from __future__ import annotations

import numpy as np

from .document import Document
from .effects import Image, apply, check_image, setting_for
from .regions import Weights, target_weights


def blend(image: Image, changed: Image, weights: Weights) -> Image:
    """Mix two images pixel by pixel: changed where the weight is 1, image where it is 0.

    A mask with only 0 and 1 picks pixels directly, which is faster and keeps every value
    exact. A soft edge needs the weighted mix in floating point.
    """
    hard = np.isin(weights, (0.0, 1.0)).all()
    if hard:
        result: Image = np.where(weights[..., None] > 0.5, changed, image)
        return result
    w = weights[..., None]
    mixed = image.astype(np.float32) * (1 - w) + changed.astype(np.float32) * w
    return np.clip(np.rint(mixed), 0, 255).astype(np.uint8)


def scaled_amount(effect: str, amount: int, factor: float) -> int:
    """Scale a blur or pixelate amount to an image factor times the size of the original.

    The result is at least 1, so a strong blur on the original never vanishes on a small
    preview. Effects that are not distances are returned unchanged.
    """
    if not setting_for(effect).spatial:
        return amount
    return max(1, round(amount * factor))


def render(image: Image, document: Document) -> Image:
    """Return a new image with every visible layer applied, in order.

    The image may be smaller than the original photo, for a preview. A layer that needs regions
    when the document has none is skipped, so a new photo with a layer and no faces yet still
    shows something.
    """
    check_image(image)
    height, width = image.shape[:2]
    factor = width / document.width
    result = image
    for layer in document.layers:
        if not layer.visible:
            continue
        regions = [region.scaled(factor) for region in document.regions_for(layer)]
        weights = target_weights(height, width, regions, layer.area)
        if weights is None or not weights.any():
            continue
        changed = apply(result, layer.effect, scaled_amount(layer.effect, layer.amount, factor))
        result = blend(result, changed, weights)
    return result.copy() if result is image else result
