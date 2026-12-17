"""What the editor can ask the desktop app to do: the methods JavaScript sees as pywebview.api.

pywebview turns every public method of DesktopApi into an async function in the window, so the
editor writes `await window.pywebview.api.preview(document)` and gets back what the method
returns, converted to JSON. Bytes cannot travel as JSON, so images and files go as base64 text.

The file dialogs sit behind the small Dialogs interface. The app passes in real dialogs from
pywebview, and the tests pass in fake ones, so every method here runs in pytest without a
window.
"""

from __future__ import annotations

import base64
import threading
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from ..batch import EXTENSIONS, Result, find_photos, run_batch
from ..document import read_document
from ..images import Format, check_format
from ..session import Session, versions

PHOTO_TYPES = ("Photos (*.jpg;*.jpeg;*.png;*.webp)",)
PROJECT_TYPES = ("MaskLight projects (*.masklight)",)
IMAGE_TYPES: dict[Format, tuple[str, ...]] = {
    "png": ("PNG image (*.png)",),
    "jpeg": ("JPEG image (*.jpg;*.jpeg)",),
    "webp": ("WebP image (*.webp)",),
}


class Dialogs(Protocol):
    """The native file dialogs. Each returns the chosen path, or None when cancelled."""

    def open_file(self, file_types: tuple[str, ...]) -> Path | None:
        """Ask for one file of these types."""
        ...

    def save_file(self, name: str, file_types: tuple[str, ...]) -> Path | None:
        """Ask where to save, with this name filled in."""
        ...

    def choose_folder(self) -> Path | None:
        """Ask for a folder."""
        ...


@dataclass
class Saved:
    """Where the current project was last saved, so Save writes there again without asking."""

    path: Path | None = None


def to_text(data: bytes) -> str:
    """Bytes as base64 text, the way they travel to JavaScript."""
    return base64.b64encode(data).decode("ascii")


def from_text(text: str) -> bytes:
    """Base64 text from JavaScript back to bytes."""
    return base64.b64decode(text, validate=True)


class DesktopApi:
    """The engine Session, plus what only a desktop app can do: dialogs, files and folders.

    pywebview answers each call from JavaScript on a new thread, so two calls could arrive at
    the same moment, such as a preview while a project is saving. The lock makes them take turns,
    so the session never sees two calls at once.
    """

    def __init__(
        self,
        dialogs: Dialogs,
        notify: Callable[[str, dict[str, Any]], None] | None = None,
        start_with: Path | None = None,
    ) -> None:
        self._session = Session()
        self._dialogs = dialogs
        self._notify = notify or (lambda event, data: None)
        self._lock = threading.Lock()
        self._saved = Saved()
        self._start_with = start_with

    def _failure(self, error: Exception) -> dict[str, Any]:
        return {"error": str(error)}

    # --- Opening ---

    def versions(self) -> dict[str, str]:
        """The versions for the editor's About panel."""
        return versions()

    def startup(self) -> dict[str, Any] | None:
        """A photo or project the app was started with, such as a double-clicked .masklight."""
        path, self._start_with = self._start_with, None
        return None if path is None else self._open_path(path)

    def choose_photo(self) -> dict[str, Any] | None:
        """Ask for a photo or a project and open it. None when the dialog is cancelled."""
        path = self._dialogs.open_file(PHOTO_TYPES + PROJECT_TYPES)
        return None if path is None else self._open_path(path)

    def _open_path(self, path: Path) -> dict[str, Any]:
        try:
            data = path.read_bytes()
            with self._lock:
                if path.suffix.lower() == ".masklight":
                    opened = self._session.open_project(data)
                    self._saved.path = path
                else:
                    opened = self._session.open_photo(path.name, data)
                    self._saved.path = None
            return opened
        except (OSError, ValueError) as error:
            return self._failure(error)

    def open_photo(self, name: str, data: str) -> dict[str, Any]:
        """Open a photo whose bytes the editor already has, from a drop or the samples."""
        try:
            with self._lock:
                opened = self._session.open_photo(name, from_text(data))
                self._saved.path = None
            return opened
        except ValueError as error:
            return self._failure(error)

    def open_project(self, data: str) -> dict[str, Any]:
        """Open a .masklight file the editor already has, from a drop."""
        try:
            with self._lock:
                opened = self._session.open_project(from_text(data))
                self._saved.path = None
            return opened
        except ValueError as error:
            return self._failure(error)

    # --- Editing ---

    def find_faces(self, first_id: int = 1) -> dict[str, Any]:
        """Session.find_faces, with the regions under "regions"."""
        try:
            with self._lock:
                return {"regions": self._session.find_faces(first_id)}
        except ValueError as error:
            return self._failure(error)

    def preview(self, document: dict[str, Any]) -> dict[str, Any]:
        """Session.preview, with the JPEG as base64 under "image"."""
        try:
            with self._lock:
                return {"image": to_text(self._session.preview(document))}
        except ValueError as error:
            return self._failure(error)

    def original(self) -> dict[str, Any]:
        """Session.original, with the JPEG as base64 under "image"."""
        try:
            with self._lock:
                return {"image": to_text(self._session.original())}
        except ValueError as error:
            return self._failure(error)

    def thumbnails(self) -> dict[str, Any]:
        """Session.thumbnails, each JPEG as base64 under "images"."""
        try:
            with self._lock:
                found = self._session.thumbnails()
            return {"images": {effect: to_text(data) for effect, data in found.items()}}
        except ValueError as error:
            return self._failure(error)

    # --- Saving ---

    def export_image(self, document: dict[str, Any], fmt: str) -> dict[str, Any] | None:
        """Ask where to save the edited photo and save it at full size."""
        try:
            chosen = check_format(fmt)
        except ValueError as error:
            return self._failure(error)
        photo = self._session.photo
        stem = Path(photo.name).stem if photo else "photo"
        path = self._dialogs.save_file(f"{stem}-masklight{EXTENSIONS[chosen]}", IMAGE_TYPES[chosen])
        if path is None:
            return None
        try:
            with self._lock:
                data = self._session.export(document, chosen)
            path.write_bytes(data)
            return {"path": str(path), "name": path.name}
        except (OSError, ValueError) as error:
            return self._failure(error)

    def save_project(
        self, document: dict[str, Any], save_as: bool = False
    ) -> dict[str, Any] | None:
        """Save the project where it was saved before, or ask where the first time."""
        path = self._saved.path
        if path is None or save_as:
            photo = self._session.photo
            stem = Path(photo.name).stem if photo else "photo"
            path = self._dialogs.save_file(f"{stem}.masklight", PROJECT_TYPES)
            if path is None:
                return None
        try:
            with self._lock:
                data = self._session.save_project(document)
            path.write_bytes(data)
            self._saved.path = path
            return {"path": str(path), "name": path.name}
        except (OSError, ValueError) as error:
            return self._failure(error)

    def run_batch(self, document: dict[str, Any], fmt: str, faces: bool) -> dict[str, Any] | None:
        """Ask for a folder of photos and a folder for the results, then edit them all.

        Each finished photo sends a "batch" event to the editor with how many are done, so it
        can show progress while this call is still running.
        """
        try:
            chosen = check_format(fmt)
            recipe = read_document(document)
        except ValueError as error:
            return self._failure(error)
        source = self._dialogs.choose_folder()
        if source is None:
            return None
        photos = find_photos(source)
        if not photos:
            return self._failure(ValueError(f"There are no photos in {source.name}."))
        target = self._dialogs.choose_folder()
        if target is None:
            return None

        def progress(number: int, result: Result) -> None:
            update = {"done": number, "total": len(photos), "name": result.source.name}
            self._notify("batch", update)

        results = run_batch(recipe, photos, target, chosen, faces, progress)
        failed = [r for r in results if r.error]
        return {
            "saved": len(results) - len(failed),
            "skipped": [{"name": r.source.name, "error": r.error} for r in failed],
            "folder": str(target),
        }
