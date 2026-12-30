"""Batch editing: the same layers on a whole folder of photos.

A layer that works "inside the regions" needs regions on each photo. Batch editing finds new
faces on every photo by default, which is what makes "blur every face in 200 photos" work. It
can also keep the project's own regions and move them to each photo by proportion, for photos
taken from the same spot. A photo that fails is reported and skipped, and the rest go on.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass, replace
from pathlib import Path

from .detect import face_regions
from .document import Document
from .effects import Image
from .images import WORKING_SIDE, Format, check_format, decode, encode, resize
from .render import render

PHOTO_TYPES = {".jpg", ".jpeg", ".png", ".webp"}
EXTENSIONS: dict[Format, str] = {"png": ".png", "jpeg": ".jpg", "webp": ".webp"}


@dataclass(frozen=True)
class Result:
    """What happened to one photo: where it was saved, or why it was skipped."""

    source: Path
    output: Path | None
    faces: int
    error: str | None = None


def find_photos(folder: Path) -> list[Path]:
    """The photos directly inside a folder, sorted by name. Hidden files are left out."""
    return sorted(
        path
        for path in folder.iterdir()
        if path.is_file() and not path.name.startswith(".") and path.suffix.lower() in PHOTO_TYPES
    )


def free_path(folder: Path, stem: str, suffix: str) -> Path:
    """A path in folder that no file uses yet: stem.png, then stem-2.png, stem-3.png, and on."""
    path = folder / f"{stem}{suffix}"
    number = 2
    while path.exists():
        path = folder / f"{stem}-{number}{suffix}"
        number += 1
    return path


def recipe_for(recipe: Document, image: Image, faces: bool) -> Document:
    """The recipe moved to one photo, with its own faces or with the regions scaled to fit."""
    height, width = image.shape[:2]
    if faces:
        working = resize(image, WORKING_SIDE)
        regions = tuple(face_regions(working, image.shape[1] / working.shape[1]))
        # Layers that named the old regions by id now use all of the new ones.
        layers = tuple(replace(layer, regions=None) for layer in recipe.layers)
        return Document(width, height, regions, layers)
    sx, sy = width / recipe.width, height / recipe.height
    regions = tuple(
        replace(r, x=r.x * sx, y=r.y * sy, width=r.width * sx, height=r.height * sy)
        for r in recipe.regions
    )
    return Document(width, height, regions, recipe.layers)


def run_batch(
    recipe: Document,
    photos: Iterable[Path],
    output: Path,
    fmt: Format = "jpeg",
    faces: bool = True,
    progress: Callable[[int, Result], None] | None = None,
) -> list[Result]:
    """Edit every photo with the recipe and save it into output under a name no file uses yet.

    progress, when given, is called after each photo with its number (from 1) and its result,
    so the desktop app and the command line can show how far the batch has come.
    """
    check_format(fmt)
    output.mkdir(parents=True, exist_ok=True)
    results: list[Result] = []
    for number, source in enumerate(photos, start=1):
        try:
            image = decode(source.read_bytes())
            document = recipe_for(recipe, image, faces)
            edited = encode(render(image, document), fmt)
            target = free_path(output, f"{source.stem}-masklight", EXTENSIONS[fmt])
            target.write_bytes(edited)
            result = Result(source, target, len(document.regions))
        except (OSError, ValueError) as error:
            result = Result(source, None, 0, str(error))
        results.append(result)
        if progress is not None:
            progress(number, result)
    return results
