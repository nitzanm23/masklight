"""MaskLight: makes the website's and the desktop app's copies of the sample photos.

Run from the repository root after adding or changing a photo in samples/:

    python scripts/prepare_samples.py

For each photo in SAMPLES it saves a web copy at the working size (1280 on the long side) and a
thumbnail in public/samples/, and lists them in src/samples.json. The faces are not stored: the
editor finds them itself, with the same masklight.detect, on the desktop and in the browser.

It also draws the product page's before and after (public/hero/), with the engine itself: the
faces found by OpenCV and the layers in HERO_LAYERS, so the page shows exactly what MaskLight
makes.
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

from masklight.images import WORKING_SIDE, decode, encode, resize
from masklight.session import Session

ROOT = Path(__file__).resolve().parent.parent
THUMB_SIDE = 160

# id, file in samples/, and its label in the editor.
SAMPLES = [
    ("person", "person.jpg", "Portrait"),
    ("astronaut", "astronaut.jpg", "Astronaut"),
    ("dog", "dog.jpg", "Dog"),
    ("cat", "cat.jpg", "Cat"),
]

HERO = "astronaut.jpg"
HERO_SIDE = 1200
HERO_LAYERS = [
    {"id": "l1", "effect": "blur", "amount": 22, "area": "outside"},
    {"id": "l2", "effect": "grayscale", "amount": 100, "area": "outside"},
    {"id": "l3", "effect": "contrast", "amount": 20, "area": "inside"},
]


def hero() -> None:
    """The product page's before and after, drawn by the engine from the hero sample."""
    out = ROOT / "public" / "hero"
    out.mkdir(parents=True, exist_ok=True)
    session = Session()
    info = session.open_photo(HERO, (ROOT / "samples" / HERO).read_bytes())
    document = {
        "format": "masklight",
        "version": 1,
        "width": info["width"],
        "height": info["height"],
        "regions": session.find_faces(),
        "layers": HERO_LAYERS,
    }
    assert session.photo is not None
    before = resize(session.photo.image, HERO_SIDE)
    after = resize(decode(session.export(document, "png")), HERO_SIDE)
    (out / "before.webp").write_bytes(encode(before, "webp", 84))
    (out / "after.webp").write_bytes(encode(after, "webp", 84))
    print(f"hero: {after.shape[1]}x{after.shape[0]}, {len(document['regions'])} face")


def main() -> None:
    out = ROOT / "public" / "samples"
    out.mkdir(parents=True, exist_ok=True)
    entries = []
    for sample_id, file, label in SAMPLES:
        image = resize(decode((ROOT / "samples" / file).read_bytes()), WORKING_SIDE)
        Image.fromarray(image).save(out / f"{sample_id}.webp", quality=84, method=6)
        thumb = Image.fromarray(image)
        thumb.thumbnail((THUMB_SIDE, THUMB_SIDE), Image.Resampling.LANCZOS)
        thumb.save(out / f"{sample_id}-thumb.webp", quality=80, method=6)
        height, width = image.shape[:2]
        entries.append({"id": sample_id, "label": label, "width": width, "height": height})
        print(f"{sample_id}: {width}x{height}")

    text = json.dumps(entries, indent=2) + "\n"
    (ROOT / "src" / "samples.json").write_text(text, encoding="utf-8")
    hero()


if __name__ == "__main__":
    main()
