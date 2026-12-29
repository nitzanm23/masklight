"""The eight effects, written by hand with NumPy arrays.

Blur, pixelate, negative, and brightness come from HaarLine, where the notebook builds them step
by step. Grayscale, sepia, contrast, and saturation are new here. No filter from OpenCV or Pillow
is used: each effect computes the whole image at once with array math, and the renderer keeps
the new pixels only where a layer's mask says so.

Every effect has one setting, its amount. Blur and pixelate measure it in pixels of the original
photo, so the renderer scales it down for a smaller preview and the preview looks like the
export.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

import numpy as np
import numpy.typing as npt

Image = npt.NDArray[np.uint8]
Effect = Literal[
    "blur", "pixelate", "grayscale", "sepia", "brightness", "contrast", "saturation", "negative"
]


@dataclass(frozen=True)
class Setting:
    """What the slider shows for an effect: its range, its starting value, and its unit."""

    label: str
    low: int
    high: int
    default: int
    unit: str
    # True when the amount is a distance in pixels, which the renderer scales with the image.
    spatial: bool = False


SETTINGS: dict[Effect, Setting] = {
    "blur": Setting("Blur", 1, 60, 16, "px", spatial=True),
    "pixelate": Setting("Pixelate", 2, 120, 28, "px", spatial=True),
    "grayscale": Setting("Black and white", 0, 100, 100, "%"),
    "sepia": Setting("Sepia", 0, 100, 80, "%"),
    "brightness": Setting("Brightness", -100, 100, 35, ""),
    "contrast": Setting("Contrast", -100, 100, 35, ""),
    "saturation": Setting("Saturation", -100, 100, 50, ""),
    "negative": Setting("Negative", 0, 100, 100, "%"),
}

EFFECTS: tuple[Effect, ...] = tuple(SETTINGS)

# How much each channel adds to the brightness people see (ITU-R BT.601, as in most editors).
LUMA = np.array([0.299, 0.587, 0.114], dtype=np.float32)


def check_image(image: Image) -> None:
    """Accept only what the effects expect: height x width x 3 bytes."""
    if (
        not isinstance(image, np.ndarray)
        or image.dtype != np.uint8
        or image.ndim != 3
        or image.shape[2] != 3
        or image.shape[0] == 0
        or image.shape[1] == 0
    ):
        raise ValueError("Expected an RGB image as a height x width x 3 uint8 array.")


def setting_for(effect: str) -> Setting:
    """The slider settings of an effect, or a ValueError for a name that is not an effect."""
    for name, setting in SETTINGS.items():
        if name == effect:
            return setting
    raise ValueError(f"Unknown effect {effect!r}. Use one of {', '.join(EFFECTS)}.")


def check_amount(effect: str, amount: object) -> int:
    """Return the amount if it is a whole number inside the effect's range, or raise."""
    setting = setting_for(effect)
    if isinstance(amount, bool) or not isinstance(amount, int):
        raise ValueError(f"The {setting.label.lower()} amount must be a whole number.")
    if not setting.low <= amount <= setting.high:
        raise ValueError(
            f"The {setting.label.lower()} amount must be from {setting.low} to {setting.high}."
        )
    return amount


def to_bytes(values: npt.NDArray[np.floating]) -> Image:
    """Round to the nearest whole value and keep it between 0 and 255."""
    # The array methods keep their types under NumPy 2.6, where np.rint and np.clip give Any.
    return values.round().clip(0, 255).astype(np.uint8)


def box_blur(image: Image, radius: int) -> Image:
    """Each pixel becomes the average of the square around it, radius pixels to each side.

    Adding up every value in the square for every pixel is slow. A summed-area table makes each
    square cost four lookups: sums[y, x] holds the total of everything above and to the left of
    (y, x), so a square's total is its bottom right corner, minus the strip above it and the
    strip to its left, plus the corner that was taken away twice.
    """
    check_image(image)
    # Mirror the edges, so pixels near the border still have a full square around them. A
    # mirror cannot be wider than the image, so a huge radius is cut to what the image allows.
    pad = min(radius, image.shape[0] - 1, image.shape[1] - 1)
    if pad < 1:
        return image.copy()
    size = 2 * pad + 1
    padded = np.pad(image, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
    sums = padded.astype(np.int64).cumsum(axis=0).cumsum(axis=1)
    sums = np.pad(sums, ((1, 0), (1, 0), (0, 0)))
    totals = sums[size:, size:] - sums[:-size, size:] - sums[size:, :-size] + sums[:-size, :-size]
    result: Image = (totals // (size * size)).astype(np.uint8)
    return result


def pixelate(image: Image, block: int) -> Image:
    """Split the image into block x block squares and paint each one its average color."""
    check_image(image)
    block = max(1, block)
    height, width = image.shape[:2]
    rows = np.arange(0, height, block)
    cols = np.arange(0, width, block)
    # reduceat adds up the pixels between each pair of starting points, first by rows, then by
    # columns, which gives one total per square.
    totals = np.add.reduceat(np.add.reduceat(image.astype(np.int64), rows, axis=0), cols, axis=1)
    # Squares on the right and bottom edges can be smaller, so each has its own pixel count.
    heights = np.diff(np.append(rows, height)).astype(np.int64)
    widths = np.diff(np.append(cols, width)).astype(np.int64)
    colors = (totals // (heights[:, None] * widths[None, :])[..., None]).astype(np.uint8)
    result: Image = colors.repeat(block, axis=0).repeat(block, axis=1)[:height, :width]
    return result


def grayscale(image: Image, amount: int) -> Image:
    """Mix each pixel toward its gray value. 100 is fully black and white."""
    check_image(image)
    pixels = image.astype(np.float32)
    gray = (pixels @ LUMA)[..., None]
    mix = amount / 100
    return to_bytes(pixels + (gray - pixels) * mix)


# The classic sepia matrix: each output channel is a weighted sum of red, green, and blue.
SEPIA = np.array(
    [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]], dtype=np.float32
)


def sepia(image: Image, amount: int) -> Image:
    """Mix each pixel toward its sepia tone, the warm brown of old photographs."""
    check_image(image)
    pixels = image.astype(np.float32)
    toned = pixels @ SEPIA.T
    mix = amount / 100
    return to_bytes(pixels + (toned - pixels) * mix)


def brightness(image: Image, amount: int) -> Image:
    """Add the same amount to every channel, kept between 0 and 255."""
    check_image(image)
    # uint8 would wrap around past 255, so the sum is done in a wider type first.
    return np.clip(image.astype(np.int16) + amount, 0, 255).astype(np.uint8)


def contrast(image: Image, amount: int) -> Image:
    """Push values away from the middle gray (128), or pull them toward it when below zero.

    The factor runs from 0 at -100, where every pixel turns middle gray, through 1 at 0, to 2
    at 100, where the distance from the middle doubles.
    """
    check_image(image)
    factor = 1 + amount / 100
    return to_bytes((image.astype(np.float32) - 128) * factor + 128)


def saturation(image: Image, amount: int) -> Image:
    """Push colors away from their own gray, or toward it when below zero.

    -100 leaves only the gray, 0 changes nothing, and 100 doubles the distance from the gray.
    """
    check_image(image)
    pixels = image.astype(np.float32)
    gray = (pixels @ LUMA)[..., None]
    factor = 1 + amount / 100
    return to_bytes(gray + (pixels - gray) * factor)


def negative(image: Image, amount: int) -> Image:
    """Turn every channel value v toward 255 - v. 100 is the full negative."""
    check_image(image)
    if amount == 100:
        result: Image = 255 - image
        return result
    pixels = image.astype(np.float32)
    return to_bytes(pixels + (255 - 2 * pixels) * (amount / 100))


def apply(image: Image, effect: str, amount: int) -> Image:
    """Run one effect on the whole image and return the new image.

    The amount is not checked against the slider's range here. Blur and pixelate expect it in
    the pixels of this image, and the renderer scales it down for a preview, which can take it
    below the range. Documents are checked when they are read, in document.py.
    """
    check_image(image)
    setting_for(effect)
    if effect == "blur":
        return box_blur(image, amount)
    if effect == "pixelate":
        return pixelate(image, amount)
    if effect == "grayscale":
        return grayscale(image, amount)
    if effect == "sepia":
        return sepia(image, amount)
    if effect == "brightness":
        return brightness(image, amount)
    if effect == "contrast":
        return contrast(image, amount)
    if effect == "saturation":
        return saturation(image, amount)
    return negative(image, amount)
