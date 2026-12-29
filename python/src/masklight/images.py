"""Reading and writing image files with Pillow.

Everything works on bytes rather than paths, because the browser has no files: it hands the
worker the bytes of the photo the visitor chose. The desktop app reads the file and passes its
bytes the same way, so both run exactly the same code.
"""

from __future__ import annotations

import io
from typing import Literal

import numpy as np

from .effects import Image, check_image

# The size the faces are found on and the editor previews, the same as HaarLine's working size,
# so a photo gives the same faces in the desktop app, the browser, and the command line.
WORKING_SIDE = 1280
# Larger photos are refused rather than risk running out of memory, in the browser above all.
MAX_PIXELS = 40_000_000

Format = Literal["png", "jpeg", "webp"]
FORMATS: tuple[Format, ...] = ("png", "jpeg", "webp")


def check_format(fmt: object) -> Format:
    """Return the format if it is one MaskLight writes, or raise ValueError."""
    for known in FORMATS:
        if fmt == known:
            return known
    raise ValueError(f"The format is one of {', '.join(FORMATS)}.")


def decode(data: bytes) -> Image:
    """Open the bytes of a photo as an upright RGB array at its full size."""
    from PIL import Image as PILImage
    from PIL import ImageOps

    try:
        with PILImage.open(io.BytesIO(data)) as source:
            if source.width * source.height > MAX_PIXELS:
                raise ValueError("This photo is over 40 megapixels. Try a smaller copy.")
            # Phones save photos sideways and record the turn in EXIF. This applies it.
            upright = ImageOps.exif_transpose(source).convert("RGB")
    except PILImage.DecompressionBombError as error:
        raise ValueError("This photo is over 40 megapixels. Try a smaller copy.") from error
    except (OSError, SyntaxError) as error:
        raise ValueError("This file is not a photo MaskLight can open.") from error
    return np.asarray(upright).copy()


def resize(image: Image, longest: int) -> Image:
    """A copy whose longest side is at most longest pixels. Smaller images are returned as is."""
    from PIL import Image as PILImage

    check_image(image)
    height, width = image.shape[:2]
    if max(height, width) <= longest:
        return image
    scale = longest / max(height, width)
    size = (max(1, round(width * scale)), max(1, round(height * scale)))
    small = PILImage.fromarray(image).resize(size, PILImage.Resampling.LANCZOS)
    return np.asarray(small).copy()


def encode(image: Image, fmt: Format = "png", quality: int = 92) -> bytes:
    """The image as the bytes of a PNG, JPEG, or WebP file."""
    from PIL import Image as PILImage

    check_image(image)
    check_format(fmt)
    buffer = io.BytesIO()
    picture = PILImage.fromarray(image)
    if fmt == "png":
        picture.save(buffer, format="PNG")
    elif fmt == "jpeg":
        picture.save(buffer, format="JPEG", quality=quality, optimize=True)
    else:
        picture.save(buffer, format="WEBP", quality=quality, method=4)
    return buffer.getvalue()
