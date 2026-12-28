"""Face detection with the Haar cascades that ship with OpenCV, the way HaarLine does it.

All four cascades run on every photo, and the one with the strongest face wins. A cascade
slides a window over the photo at many sizes, and every window position that looks like a face
is a hit. A real face collects many overlapping hits, while a pattern in fur or a shirt collects
only a few. So a cat cascade cannot claim a person, and a human cascade cannot claim a cat.

What is new here is the output: each face becomes an ellipse region with a soft edge, a little
larger than the square the cascade finds, because a face is an oval and the square cuts off the
chin and the hair.
"""

from __future__ import annotations

from .effects import Image, check_image
from .regions import Region

CASCADES = (
    "haarcascade_frontalcatface.xml",
    "haarcascade_frontalcatface_extended.xml",
    "haarcascade_frontalface_default.xml",
    "haarcascade_profileface.xml",
)

# How much wider the ellipse is than the cascade's square, how much taller again than it is wide
# (a face is longer than it is wide), and how much of its smaller side becomes the soft edge.
GROW = 1.25
TALLER = 1.1
SOFT_EDGE = 0.12


def find_boxes(image: Image, min_neighbors: int = 5) -> list[tuple[int, int, int, int]]:
    """Run all four cascades and return (x, y, width, height) for the strongest one's faces.

    min_neighbors is how many overlapping hits a spot needs before it counts at all. A face
    smaller than a tenth of the photo's short side is ignored, since at that size the cascades
    mostly find patterns in fur or grass. When two cascades have the same number of hits, the
    one earlier in CASCADES wins. The boxes come sorted from left to right.
    """
    # OpenCV is imported here and not at the top, so the rest of the package also works where
    # OpenCV is not installed, such as the website before OpenCV has loaded.
    import cv2

    check_image(image)
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    smallest = max(24, min(image.shape[:2]) // 10)
    best: tuple[int, list[tuple[int, int, int, int]]] | None = None
    for name in CASCADES:
        cascade = cv2.CascadeClassifier(cv2.data.haarcascades + name)  # type: ignore[attr-defined]
        if cascade.empty():
            continue
        # detectMultiScale2 also returns how many hits each face collected.
        found, hits = cascade.detectMultiScale2(
            gray, scaleFactor=1.1, minNeighbors=min_neighbors, minSize=(smallest, smallest)
        )
        if not len(found):
            continue
        strongest = int(max(hits))
        if best is None or strongest > best[0]:
            boxes = [(int(x), int(y), int(w), int(h)) for x, y, w, h in found]
            best = (strongest, sorted(boxes))
    return [] if best is None else best[1]


def face_regions(image: Image, scale: float = 1.0, first_id: int = 1) -> list[Region]:
    """Find the faces and return them as soft ellipse regions.

    image is the working copy the cascades run on. scale converts its pixels to pixels of the
    original photo, so the regions land on the original. Ids continue from first_id, so new faces
    never reuse the id of a region the document already has.
    """
    regions: list[Region] = []
    for number, (x, y, w, h) in enumerate(find_boxes(image), start=first_id):
        width, height = w * GROW * scale, h * GROW * TALLER * scale
        cx, cy = (x + w / 2) * scale, (y + h / 2) * scale
        regions.append(
            Region(
                id=f"r{number}",
                shape="ellipse",
                x=cx - width / 2,
                y=cy - height / 2,
                width=width,
                height=height,
                feather=min(width, height) * SOFT_EDGE,
            )
        )
    return regions
