"""Shared test data: the sample photos."""

from __future__ import annotations

import numpy as np
import pytest
from PIL import Image

from helpers import SAMPLES


@pytest.fixture(scope="session")
def person_bytes() -> bytes:
    return (SAMPLES / "person.jpg").read_bytes()


@pytest.fixture(scope="session")
def cat_crop() -> np.ndarray:
    """A small crop of a real photo, so edges and noise are tested, not just flat colors."""
    image = np.asarray(Image.open(SAMPLES / "cat.jpg").convert("RGB"))
    return image[340:383, 390:443].copy()
