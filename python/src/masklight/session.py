"""One editing session: the open photo and everything the editor asks the engine to do with it.

The desktop app and the browser both drive a Session, with the same calls. The desktop app
calls it from Python directly, and the browser calls it from a Web Worker through Pyodide. That
way the editor in TypeScript does not care where Python runs, and both always draw the same
pixels.

The session keeps three versions of the photo: the file's bytes for project files, the full
size image for exports, and a working copy at most 1280 pixels on its long side for faces and
previews, which keeps every slider move quick even on a 24 megapixel photo.
"""

from __future__ import annotations

import importlib
import importlib.util
import platform
from dataclasses import dataclass
from typing import Any

from . import __version__
from .detect import face_regions
from .document import Document, document_to_json, read_document, region_to_json
from .effects import EFFECTS, SETTINGS, Image, apply
from .images import WORKING_SIDE, Format, decode, encode, resize
from .project import read_project, write_project
from .render import render

# The previews travel to the editor as JPEG, which encodes several times faster than PNG at
# this size and looks the same on screen.
PREVIEW_QUALITY = 90
THUMBNAIL_SIDE = 160

# The libraries the About panel lists, by the module that holds each version.
LIBRARIES = {"numpy": "numpy", "pillow": "PIL", "opencv": "cv2"}


def versions() -> dict[str, str]:
    """The versions of Python, MaskLight, and each library that is installed.

    In the browser OpenCV is installed only for the first face search, so it is left out until
    then instead of being loaded just to read its version.
    """
    found = {"python": platform.python_version(), "masklight": __version__}
    for key, module in LIBRARIES.items():
        if importlib.util.find_spec(module) is not None:
            found[key] = str(importlib.import_module(module).__version__)
    return found


@dataclass(frozen=True)
class Photo:
    """The open photo: its file name and bytes, its pixels, and the working copy."""

    name: str
    data: bytes
    image: Image
    working: Image

    @property
    def scale(self) -> float:
        """Pixels of the original photo per pixel of the working copy."""
        return float(self.image.shape[1] / self.working.shape[1])

    def info(self) -> dict[str, Any]:
        """The name and full size, as the editor shows them."""
        height, width = self.image.shape[:2]
        return {"name": self.name, "width": width, "height": height}


class Session:
    """The photo being edited, and the engine calls the editor needs."""

    def __init__(self) -> None:
        self.photo: Photo | None = None

    def _require(self) -> Photo:
        if self.photo is None:
            raise ValueError("Open a photo first.")
        return self.photo

    def _document(self, data: object) -> Document:
        """Read a document and check that it was made for the open photo."""
        photo = self._require()
        document = read_document(data)
        height, width = photo.image.shape[:2]
        if (document.width, document.height) != (width, height):
            raise ValueError("These edits were made for a photo of a different size.")
        return document

    def _set_photo(self, name: str, data: bytes, image: Image) -> Photo:
        self.photo = Photo(name, data, image, resize(image, WORKING_SIDE))
        return self.photo

    # --- Opening ---
    def open_photo(self, name: str, data: bytes) -> dict[str, Any]:
        """Open a photo from the bytes of its file. Returns its name and size."""
        return self._set_photo(name, data, decode(data)).info()

    def open_project(self, data: bytes) -> dict[str, Any]:
        """Open a .masklight file. Returns the photo's name and size, and the saved document."""
        project = read_project(data)
        photo = self._set_photo(project.name, project.photo, project.image)
        return {**photo.info(), "document": document_to_json(project.document)}

    # --- Editing ---
    def find_faces(self, first_id: int = 1) -> list[dict[str, Any]]:
        """Find the faces on the working copy, as regions in pixels of the original photo."""
        photo = self._require()
        regions = face_regions(photo.working, photo.scale, first_id)
        return [region_to_json(region) for region in regions]

    def preview(self, document: object) -> bytes:
        """The edited working copy as a JPEG, for the editor to show."""
        photo = self._require()
        edited = render(photo.working, self._document(document))
        return encode(edited, "jpeg", PREVIEW_QUALITY)

    def original(self) -> bytes:
        """The working copy with no edits, as a JPEG, for the before and after comparison."""
        return encode(self._require().working, "jpeg", PREVIEW_QUALITY)

    def thumbnails(self) -> dict[str, bytes]:
        """A small square of the photo with each effect at its starting amount.

        The menu of effects shows these, so each choice already looks like the visitor's photo.
        """
        photo = self._require()
        height, width = photo.working.shape[:2]
        side = min(height, width)
        top, left = (height - side) // 2, (width - side) // 2
        square = resize(photo.working[top : top + side, left : left + side], THUMBNAIL_SIDE)
        # Thumbnail pixels per pixel of the original photo, to scale blur and pixelate.
        factor = square.shape[1] / side / photo.scale
        result: dict[str, bytes] = {}
        for effect in EFFECTS:
            setting = SETTINGS[effect]
            amount = max(1, round(setting.default * factor)) if setting.spatial else setting.default
            result[effect] = encode(apply(square, effect, amount), "jpeg", PREVIEW_QUALITY)
        return result

    # --- Saving ---
    def export(self, document: object, fmt: Format = "png") -> bytes:
        """The full-size photo with every edit, as a PNG, JPEG, or WebP file."""
        photo = self._require()
        return encode(render(photo.image, self._document(document)), fmt)

    def save_project(self, document: object) -> bytes:
        """The bytes of a .masklight file with the original photo and the edits."""
        photo = self._require()
        return write_project(photo.name, photo.data, self._document(document))
