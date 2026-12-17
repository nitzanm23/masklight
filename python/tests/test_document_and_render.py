"""Reading documents, and drawing their layers in order."""

from __future__ import annotations

from typing import Any

import numpy as np
import pytest

from masklight.document import document_to_json, read_document
from masklight.effects import grayscale, negative
from masklight.render import render, scaled_amount

from helpers import document

FACE = {"id": "r1", "shape": "rectangle", "x": 2, "y": 2, "width": 6, "height": 6}


def layer(effect: str, amount: int, area: str = "everywhere", **extra: Any) -> dict[str, Any]:
    return {"id": f"l-{effect}-{area}", "effect": effect, "amount": amount, "area": area, **extra}


def test_a_document_survives_json_both_ways() -> None:
    data = document(40, 30, regions=[{**FACE, "feather": 1.5}], layers=[layer("blur", 5, "inside")])
    parsed = read_document(data)
    assert document_to_json(parsed) == {
        **data,
        "regions": [{**FACE, "feather": 1.5}],
        "layers": [{**layer("blur", 5, "inside"), "regions": None, "visible": True}],
    }


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"format": "other"}, "not a MaskLight document"),
        ({"version": 2}, "version 2"),
        ({"width": 0}, "width"),
        ({"regions": [{**FACE, "shape": "star"}]}, "shape"),
        ({"regions": [FACE, FACE]}, "same id"),
        ({"layers": [layer("blur", 999)]}, "from 1 to 60"),
        ({"layers": [layer("blur", 5, "inside", regions=["nope"])]}, "does not exist: nope"),
        ({"layers": [layer("blur", 5, "beside")]}, "area"),
        ({"regions": [FACE] * 65}, "up to 64"),
    ],
)
def test_bad_documents_explain_the_problem(change: dict[str, Any], message: str) -> None:
    with pytest.raises(ValueError, match=message):
        read_document({**document(40, 30), **change})


def test_layers_apply_from_the_bottom_up(cat_crop: np.ndarray) -> None:
    height, width = cat_crop.shape[:2]
    gray_then_negative = read_document(
        document(width, height, layers=[layer("grayscale", 100), layer("negative", 100)])
    )
    assert np.array_equal(
        render(cat_crop, gray_then_negative), negative(grayscale(cat_crop, 100), 100)
    )


def test_inside_and_outside_split_the_photo(cat_crop: np.ndarray) -> None:
    height, width = cat_crop.shape[:2]
    doc = read_document(
        document(width, height, regions=[FACE], layers=[layer("negative", 100, "inside")])
    )
    result = render(cat_crop, doc)
    assert np.array_equal(result[2:8, 2:8], 255 - cat_crop[2:8, 2:8])
    assert np.array_equal(result[10:, 10:], cat_crop[10:, 10:])


def test_hidden_layers_and_layers_without_regions_are_skipped(cat_crop: np.ndarray) -> None:
    height, width = cat_crop.shape[:2]
    doc = read_document(
        document(
            width,
            height,
            layers=[layer("negative", 100, visible=False), layer("blur", 3, "inside")],
        )
    )
    assert np.array_equal(render(cat_crop, doc), cat_crop)


def test_a_layer_can_use_only_some_regions(cat_crop: np.ndarray) -> None:
    height, width = cat_crop.shape[:2]
    other = {**FACE, "id": "r2", "x": 20, "y": 20}
    doc = read_document(
        document(
            width,
            height,
            regions=[FACE, other],
            layers=[layer("negative", 100, "inside", regions=["r2"])],
        )
    )
    result = render(cat_crop, doc)
    assert np.array_equal(result[2:8, 2:8], cat_crop[2:8, 2:8])
    assert np.array_equal(result[20:26, 20:26], 255 - cat_crop[20:26, 20:26])


def test_a_half_size_preview_draws_the_regions_in_the_same_place(cat_crop: np.ndarray) -> None:
    height, width = cat_crop.shape[:2]
    doc = read_document(
        document(
            width * 2,
            height * 2,
            regions=[{**FACE, "x": 4, "y": 4, "width": 12, "height": 12}],
            layers=[layer("negative", 100, "inside")],
        )
    )
    result = render(cat_crop, doc)
    assert np.array_equal(result[2:8, 2:8], 255 - cat_crop[2:8, 2:8])


def test_distances_scale_with_the_preview() -> None:
    assert scaled_amount("blur", 20, 0.25) == 5
    assert scaled_amount("pixelate", 3, 0.1) == 1
    assert scaled_amount("brightness", 40, 0.25) == 40


def test_render_never_changes_its_input(cat_crop: np.ndarray) -> None:
    before = cat_crop.copy()
    height, width = cat_crop.shape[:2]
    render(cat_crop, read_document(document(width, height, layers=[layer("negative", 100)])))
    assert np.array_equal(cat_crop, before)
