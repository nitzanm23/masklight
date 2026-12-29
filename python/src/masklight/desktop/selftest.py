"""A check of the packaged app that needs no window: the release workflow runs it on each build.

It opens a bundled sample photo, finds its face, renders an edit, and exports it, the same calls
the editor makes. A missing file in the installer, such as OpenCV's cascade files or the built
editor, fails here instead of on someone's computer.
"""

from __future__ import annotations

import sys
from pathlib import Path

from ..session import Session

SAMPLE = "samples/person.webp"


def run(ui: Path) -> int:
    """Print one line per step and return 0 when every step passed."""
    checks: list[tuple[str, bool]] = []
    checks.append(("editor page", (ui / "index.html").is_file()))
    sample = ui / SAMPLE
    checks.append(("sample photo", sample.is_file()))
    if sample.is_file():
        try:
            session = Session()
            info = session.open_photo(sample.name, sample.read_bytes())
            faces = session.find_faces()
            document = {
                "format": "masklight",
                "version": 1,
                "width": info["width"],
                "height": info["height"],
                "regions": faces,
                "layers": [
                    {"id": "l1", "effect": "blur", "amount": 16, "area": "outside"},
                ],
            }
            checks.append(("face found", len(faces) > 0))
            checks.append(("preview", len(session.preview(document)) > 0))
            checks.append(("export", session.export(document, "png").startswith(b"\x89PNG")))
        # Any failure here, of any kind, is a failed check.
        except Exception as error:
            checks.append((f"engine ({error})", False))
    # A Windows app built without a console has no stdout. The exit code still tells.
    for name, passed in checks:
        if sys.stdout is not None:
            print(f"{'ok' if passed else 'FAILED'}  {name}")
    return 0 if all(passed for _, passed in checks) else 1
