"""Shared helpers for the tests: where the sample photos are, and a document builder."""

from __future__ import annotations

from pathlib import Path
from typing import Any

SAMPLES = Path(__file__).parents[2] / "samples"


def document(width: int, height: int, **parts: Any) -> dict[str, Any]:
    """A valid document as JSON, with regions and layers when given."""
    return {
        "format": "masklight",
        "version": 1,
        "width": width,
        "height": height,
        "regions": parts.get("regions", []),
        "layers": parts.get("layers", []),
    }
