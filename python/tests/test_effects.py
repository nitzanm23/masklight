"""The effects: each against a plain loop or a property that must hold."""

from __future__ import annotations

import numpy as np
import pytest

from masklight.effects import (
    EFFECTS,
    apply,
    box_blur,
    brightness,
    check_amount,
    contrast,
    grayscale,
    negative,
    pixelate,
    saturation,
    sepia,
    setting_for,
)


def blur_loops(image: np.ndarray, radius: int) -> np.ndarray:
    """The blur as plain loops, the way HaarLine's notebook first writes it."""
    size = 2 * radius + 1
    padded = np.pad(image, ((radius, radius), (radius, radius), (0, 0)), mode="reflect")
    out = np.zeros_like(image)
    for y in range(image.shape[0]):
        for x in range(image.shape[1]):
            for c in range(3):
                window = padded[y : y + size, x : x + size, c]
                out[y, x, c] = int(window.sum()) // (size * size)
    return out


def pixelate_loops(image: np.ndarray, block: int) -> np.ndarray:
    out = image.copy()
    for top in range(0, image.shape[0], block):
        for left in range(0, image.shape[1], block):
            square = image[top : top + block, left : left + block]
            color = square.astype(np.int64).sum(axis=(0, 1)) // (square.shape[0] * square.shape[1])
            out[top : top + block, left : left + block] = color
    return out


@pytest.mark.parametrize("radius", [1, 3, 7])
def test_blur_matches_the_loops(cat_crop: np.ndarray, radius: int) -> None:
    assert np.array_equal(box_blur(cat_crop, radius), blur_loops(cat_crop, radius))


@pytest.mark.parametrize("block", [2, 5, 9])
def test_pixelate_matches_the_loops(cat_crop: np.ndarray, block: int) -> None:
    assert np.array_equal(pixelate(cat_crop, block), pixelate_loops(cat_crop, block))


def test_blur_wider_than_the_image_is_cut_to_fit() -> None:
    tiny = np.full((3, 4, 3), 90, dtype=np.uint8)
    assert np.array_equal(box_blur(tiny, 50), tiny)


@pytest.mark.parametrize("effect", EFFECTS)
def test_every_effect_keeps_the_size_and_type(cat_crop: np.ndarray, effect: str) -> None:
    result = apply(cat_crop, effect, setting_for(effect).default)
    assert result.shape == cat_crop.shape
    assert result.dtype == np.uint8


def test_full_grayscale_has_equal_channels(cat_crop: np.ndarray) -> None:
    gray = grayscale(cat_crop, 100)
    assert np.abs(gray[..., 0].astype(int) - gray[..., 2]).max() <= 1


def test_no_saturation_matches_full_grayscale(cat_crop: np.ndarray) -> None:
    assert np.array_equal(saturation(cat_crop, -100), grayscale(cat_crop, 100))


@pytest.mark.parametrize(
    ("effect", "amount"),
    [("grayscale", 0), ("sepia", 0), ("brightness", 0), ("contrast", 0), ("saturation", 0)],
)
def test_zero_changes_nothing(cat_crop: np.ndarray, effect: str, amount: int) -> None:
    assert np.array_equal(apply(cat_crop, effect, amount), cat_crop)


def test_full_negative_flips_every_value(cat_crop: np.ndarray) -> None:
    assert np.array_equal(negative(cat_crop, 100), 255 - cat_crop)
    assert np.array_equal(negative(cat_crop, 0), cat_crop)


def test_brightness_stays_inside_0_and_255() -> None:
    edges = np.array([[[0, 128, 255]]], dtype=np.uint8)
    assert brightness(edges, 100).tolist() == [[[100, 228, 255]]]
    assert brightness(edges, -100).tolist() == [[[0, 28, 155]]]


def test_lowest_contrast_is_middle_gray(cat_crop: np.ndarray) -> None:
    assert (contrast(cat_crop, -100) == 128).all()


def test_sepia_is_warm() -> None:
    gray = np.full((2, 2, 3), 120, dtype=np.uint8)
    toned = sepia(gray, 100)[0, 0].astype(int)
    assert toned[0] > toned[1] > toned[2]


@pytest.mark.parametrize(
    ("effect", "amount", "message"),
    [
        ("blur", 0, "from 1 to 60"),
        ("blur", 2.5, "whole number"),
        ("brightness", True, "whole number"),
        ("glow", 10, "Unknown effect"),
    ],
)
def test_amounts_are_checked(effect: str, amount: object, message: str) -> None:
    with pytest.raises(ValueError, match=message):
        check_amount(effect, amount)


def test_a_wrong_image_is_refused() -> None:
    with pytest.raises(ValueError, match="RGB image"):
        apply(np.zeros((4, 4), dtype=np.uint8), "blur", 3)
