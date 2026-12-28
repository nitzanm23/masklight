"""Project files: one .masklight file with the original photo and the edits, to open again later.

A project is a ZIP archive with two entries. manifest.json holds the document and the photo's
file name. The photo is stored exactly as it was opened, so a JPEG stays the same JPEG and
nothing is lost. Reading a project checks the archive before trusting it: the entry sizes, the
document, and that the document was made for a photo of this size.
"""

from __future__ import annotations

import io
import json
import zipfile
from dataclasses import dataclass
from pathlib import PurePath
from typing import Any

from . import __version__
from .document import Document, document_to_json, read_document
from .effects import Image
from .images import decode

KIND = "masklight-project"
VERSION = 1
MANIFEST = "manifest.json"
# The photo is limited to 40 megapixels, which no reasonable file stretches past this.
MAX_ENTRY = 150_000_000
PHOTO_TYPES = (".jpg", ".jpeg", ".png", ".webp")


@dataclass(frozen=True)
class Project:
    """A project read back from a file: the photo's name, bytes and pixels, and the edits."""

    name: str
    photo: bytes
    image: Image
    document: Document


def photo_entry(name: str) -> str:
    """The archive entry for the photo: photo plus the original file's extension."""
    suffix = PurePath(name).suffix.lower()
    return "photo" + (suffix if suffix in PHOTO_TYPES else ".jpg")


def write_project(name: str, photo: bytes, document: Document) -> bytes:
    """Pack the photo and the document into the bytes of a .masklight file."""
    entry = photo_entry(name)
    manifest: dict[str, Any] = {
        "kind": KIND,
        "version": VERSION,
        "app": __version__,
        "name": PurePath(name).name,
        "photo": entry,
        "document": document_to_json(document),
    }
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr(MANIFEST, json.dumps(manifest, indent=2), zipfile.ZIP_DEFLATED)
        # Photos are compressed already, so they are stored as they are.
        archive.writestr(entry, photo, zipfile.ZIP_STORED)
    return buffer.getvalue()


def read_project(data: bytes) -> Project:
    """Unpack and check a .masklight file. Raises ValueError with a readable message."""
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile as error:
        raise ValueError("This file is not a MaskLight project.") from error
    with archive:
        entries = {info.filename: info for info in archive.infolist()}
        if MANIFEST not in entries:
            raise ValueError("This file is not a MaskLight project.")
        # A ZIP entry can expand to far more than its compressed size, so the stated size is
        # checked before anything is read.
        if any(info.file_size > MAX_ENTRY for info in entries.values()):
            raise ValueError("This project has an entry that is too large.")
        try:
            manifest = json.loads(archive.read(MANIFEST))
        except (ValueError, UnicodeDecodeError) as error:
            raise ValueError("The project's manifest is damaged.") from error
        if not isinstance(manifest, dict) or manifest.get("kind") != KIND:
            raise ValueError("This file is not a MaskLight project.")
        if manifest.get("version") != VERSION:
            raise ValueError("This project was saved by a newer version of MaskLight.")
        entry = manifest.get("photo")
        if not isinstance(entry, str) or entry not in entries or entry == MANIFEST:
            raise ValueError("The project's photo is missing.")
        photo = archive.read(entry)
    document = read_document(manifest.get("document"))
    image = decode(photo)
    if (document.width, document.height) != (image.shape[1], image.shape[0]):
        raise ValueError("The project's edits do not match the size of its photo.")
    name = manifest.get("name")
    return Project(name if isinstance(name, str) and name else entry, photo, image, document)
