"""Region masks: hard and soft edges, rectangles and ellipses, inside and outside."""

from __future__ import annotations

import numpy as np

from masklight.regions import Region, region_weights, target_weights


def rect(x: float, y: float, w: float, h: float, feather: float = 0) -> Region:
    return Region("r1", "rectangle", x, y, w, h, feather)


def test_a_hard_rectangle_covers_exactly_its_pixels() -> None:
    weights = region_weights(10, 12, rect(2, 3, 4, 5))
    expected = np.zeros((10, 12), dtype=np.float32)
    expected[3:8, 2:6] = 1
    assert np.array_equal(weights, expected)


def test_a_region_partly_outside_the_photo_is_cut() -> None:
    weights = region_weights(10, 10, rect(-5, 8, 8, 10))
    assert weights[8:, :3].all()
    assert weights.sum() == 6


def test_a_region_fully_outside_the_photo_has_no_pixels() -> None:
    assert not region_weights(10, 10, rect(20, 20, 5, 5)).any()


def test_an_ellipse_holds_its_center_and_not_its_corners() -> None:
    weights = region_weights(40, 40, Region("r1", "ellipse", 0, 0, 40, 40))
    assert weights[20, 20] == 1
    assert weights[0, 0] == 0
    assert weights[39, 39] == 0


def test_a_soft_edge_ramps_inward_from_0_to_1() -> None:
    weights = region_weights(1, 40, rect(0, -20, 40, 41, feather=10))
    row = weights[0]
    assert row[0] < row[4] < row[9] < 1
    assert (row[10:30] == 1).all()
    assert ((row >= 0) & (row <= 1)).all()


def test_overlapping_regions_take_the_strongest_weight() -> None:
    a = Region("a", "rectangle", 0, 0, 6, 6, feather=3)
    b = Region("b", "rectangle", 2, 2, 6, 6)
    union = target_weights(10, 10, [a, b], "inside")
    assert union is not None
    assert union[3, 3] == 1


def test_outside_is_the_opposite_of_inside() -> None:
    regions = [Region("r1", "ellipse", 1, 1, 8, 6, feather=2)]
    inside = target_weights(10, 10, regions, "inside")
    outside = target_weights(10, 10, regions, "outside")
    assert inside is not None and outside is not None
    assert np.allclose(inside + outside, 1)


def test_everywhere_needs_no_regions_and_the_others_do() -> None:
    everywhere = target_weights(4, 5, [], "everywhere")
    assert everywhere is not None and everywhere.all()
    assert target_weights(4, 5, [], "inside") is None
    assert target_weights(4, 5, [], "outside") is None


def test_scaling_a_region_scales_every_measure() -> None:
    region = Region("r1", "ellipse", 10, 20, 30, 40, feather=5).scaled(0.5)
    assert (region.x, region.y, region.width, region.height, region.feather) == (5, 10, 15, 20, 2.5)
