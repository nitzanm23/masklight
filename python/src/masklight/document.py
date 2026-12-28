"""A document: the regions and the layers of effects on one photo, as plain data.

The editor sends a document as JSON to the renderer, a project file stores one next to the
photo, and the command line reads one to edit many photos the same way. Every number in it is
in pixels of the original photo, so the same document fits the full photo and a smaller preview.

Reading checks everything and explains the first problem it finds, so a damaged project file
gives a clear message instead of a crash halfway through a render.
"""

from __future__ import annotations

import math
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any, cast

from .effects import EFFECTS, Effect, check_amount
from .regions import AREAS, SHAPES, Area, Region, Shape

FORMAT = "masklight"
VERSION = 1

# Enough for any real edit, and a limit on what a damaged or hostile file can ask for.
MAX_REGIONS = 64
MAX_LAYERS = 32
MAX_SIDE = 20_000


@dataclass(frozen=True)
class Layer:
    """One effect, where it applies, and whether it is turned on.

    regions lists the ids of the regions the layer uses. None means all of them, so a layer
    that blurs "outside the regions" keeps working when another face is found later.
    """

    id: str
    effect: Effect
    amount: int
    area: Area
    regions: tuple[str, ...] | None = None
    visible: bool = True


@dataclass(frozen=True)
class Document:
    """The size of the original photo, its regions, and its layers from bottom to top."""

    width: int
    height: int
    regions: tuple[Region, ...] = ()
    layers: tuple[Layer, ...] = field(default_factory=tuple)

    def regions_for(self, layer: Layer) -> list[Region]:
        """The regions a layer applies to, in the order they were added."""
        if layer.regions is None:
            return list(self.regions)
        wanted = set(layer.regions)
        return [region for region in self.regions if region.id in wanted]


def _number(data: Mapping[str, Any], key: str, where: str) -> float:
    value = data.get(key)
    if isinstance(value, bool) or not isinstance(value, int | float) or not math.isfinite(value):
        raise ValueError(f"{where}: {key} must be a number.")
    return float(value)


def _text(data: Mapping[str, Any], key: str, where: str) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not value or len(value) > 40:
        raise ValueError(f"{where}: {key} must be a short piece of text.")
    return value


def read_region(data: object, index: int) -> Region:
    """One region from JSON, checked."""
    where = f"Region {index + 1}"
    if not isinstance(data, Mapping):
        raise ValueError(f"{where} must be an object.")
    shape = data.get("shape")
    if shape not in SHAPES:
        raise ValueError(f'{where}: shape must be "rectangle" or "ellipse".')
    region = Region(
        id=_text(data, "id", where),
        shape=cast(Shape, shape),
        x=_number(data, "x", where),
        y=_number(data, "y", where),
        width=_number(data, "width", where),
        height=_number(data, "height", where),
        feather=_number(data, "feather", where) if "feather" in data else 0.0,
    )
    if region.width < 1 or region.height < 1:
        raise ValueError(f"{where} must be at least 1 pixel wide and tall.")
    if region.feather < 0:
        raise ValueError(f"{where}: the soft edge cannot be negative.")
    return region


def read_layer(data: object, index: int, region_ids: set[str]) -> Layer:
    """One layer from JSON, checked against the regions the document has."""
    where = f"Layer {index + 1}"
    if not isinstance(data, Mapping):
        raise ValueError(f"{where} must be an object.")
    effect = data.get("effect")
    if effect not in EFFECTS:
        raise ValueError(f"{where}: unknown effect {effect!r}.")
    area = data.get("area")
    if area not in AREAS:
        raise ValueError(f'{where}: area must be "everywhere", "inside" or "outside".')
    try:
        amount = check_amount(cast(str, effect), data.get("amount"))
    except ValueError as error:
        raise ValueError(f"{where}: {error}") from None
    regions = data.get("regions")
    chosen: tuple[str, ...] | None = None
    if regions is not None:
        if not isinstance(regions, list) or not all(isinstance(r, str) for r in regions):
            raise ValueError(f"{where}: regions must be a list of region ids, or null for all.")
        missing = [r for r in regions if r not in region_ids]
        if missing:
            raise ValueError(f"{where} uses a region that does not exist: {missing[0]}.")
        chosen = tuple(regions)
    visible = data.get("visible", True)
    if not isinstance(visible, bool):
        raise ValueError(f"{where}: visible must be true or false.")
    return Layer(
        id=_text(data, "id", where),
        effect=cast(Effect, effect),
        amount=amount,
        area=cast(Area, area),
        regions=chosen,
        visible=visible,
    )


def read_document(data: object) -> Document:
    """A whole document from parsed JSON, checked. Raises ValueError with a readable message."""
    if not isinstance(data, Mapping):
        raise ValueError("A document must be a JSON object.")
    if data.get("format") != FORMAT:
        raise ValueError("This is not a MaskLight document.")
    version = data.get("version")
    if version != VERSION:
        raise ValueError(f"This document is version {version}, and this app reads version 1.")
    width, height = data.get("width"), data.get("height")
    for name, side in (("width", width), ("height", height)):
        if isinstance(side, bool) or not isinstance(side, int) or not 1 <= side <= MAX_SIDE:
            raise ValueError(f"The photo {name} must be a whole number from 1 to {MAX_SIDE}.")
    raw_regions, raw_layers = data.get("regions", []), data.get("layers", [])
    if not isinstance(raw_regions, list) or not isinstance(raw_layers, list):
        raise ValueError("regions and layers must be lists.")
    if len(raw_regions) > MAX_REGIONS or len(raw_layers) > MAX_LAYERS:
        raise ValueError(f"A document holds up to {MAX_REGIONS} regions and {MAX_LAYERS} layers.")
    regions = tuple(read_region(item, i) for i, item in enumerate(raw_regions))
    ids = {region.id for region in regions}
    if len(ids) != len(regions):
        raise ValueError("Two regions have the same id.")
    layers = tuple(read_layer(item, i, ids) for i, item in enumerate(raw_layers))
    if len({layer.id for layer in layers}) != len(layers):
        raise ValueError("Two layers have the same id.")
    return Document(cast(int, width), cast(int, height), regions, layers)


def region_to_json(region: Region) -> dict[str, Any]:
    """A region as JSON, rounded to tenths of a pixel to keep files short."""
    return {
        "id": region.id,
        "shape": region.shape,
        "x": round(region.x, 1),
        "y": round(region.y, 1),
        "width": round(region.width, 1),
        "height": round(region.height, 1),
        "feather": round(region.feather, 1),
    }


def document_to_json(document: Document) -> dict[str, Any]:
    """The document as JSON, the same shape read_document accepts."""
    return {
        "format": FORMAT,
        "version": VERSION,
        "width": document.width,
        "height": document.height,
        "regions": [region_to_json(region) for region in document.regions],
        "layers": [
            {
                "id": layer.id,
                "effect": layer.effect,
                "amount": layer.amount,
                "area": layer.area,
                "regions": None if layer.regions is None else list(layer.regions),
                "visible": layer.visible,
            }
            for layer in document.layers
        ],
    }
