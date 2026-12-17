"""Batch editing and the masklight command."""

from __future__ import annotations

import shutil
from pathlib import Path

import pytest
from PIL import Image

from masklight.batch import find_photos, free_path, run_batch
from masklight.cli import main
from masklight.document import read_document
from masklight.images import decode
from masklight.project import write_project

from helpers import SAMPLES, document

BLUR_OUTSIDE = [{"id": "l1", "effect": "blur", "amount": 12, "area": "outside"}]


@pytest.fixture
def folder(tmp_path: Path) -> Path:
    """Two sample photos, a file that is not a photo, and a hidden file."""
    photos = tmp_path / "photos"
    photos.mkdir()
    shutil.copy(SAMPLES / "person.jpg", photos / "person.jpg")
    shutil.copy(SAMPLES / "dog.jpg", photos / "dog.jpg")
    (photos / "broken.jpg").write_bytes(b"not a photo")
    (photos / ".DS_Store").write_bytes(b"")
    (photos / "notes.txt").write_text("not a photo either")
    return photos


@pytest.fixture
def project(tmp_path: Path) -> Path:
    data = (SAMPLES / "person.jpg").read_bytes()
    width, height = decode(data).shape[1::-1]
    path = tmp_path / "recipe.masklight"
    path.write_bytes(
        write_project(
            "person.jpg", data, read_document(document(width, height, layers=BLUR_OUTSIDE))
        )
    )
    return path


def test_only_photos_are_found_and_hidden_files_are_left_out(folder: Path) -> None:
    assert [p.name for p in find_photos(folder)] == ["broken.jpg", "dog.jpg", "person.jpg"]


def test_names_already_in_use_are_never_overwritten(tmp_path: Path) -> None:
    (tmp_path / "a.png").write_bytes(b"")
    (tmp_path / "a-2.png").write_bytes(b"")
    assert free_path(tmp_path, "a", ".png").name == "a-3.png"


def test_a_batch_finds_faces_in_each_photo_and_skips_broken_files(
    folder: Path, tmp_path: Path
) -> None:
    recipe = read_document(document(100, 100, layers=BLUR_OUTSIDE))
    seen: list[int] = []
    results = run_batch(
        recipe, find_photos(folder), tmp_path / "out", "jpeg", progress=lambda n, r: seen.append(n)
    )
    assert seen == [1, 2, 3]
    broken, dog, person = results
    assert broken.error is not None and broken.output is None
    assert dog.faces == 1 and person.faces == 1
    assert person.output is not None
    with Image.open(person.output) as saved, Image.open(SAMPLES / "person.jpg") as original:
        assert saved.size == original.size


def test_a_batch_can_keep_the_project_regions_scaled_to_each_photo(
    folder: Path, tmp_path: Path
) -> None:
    region = {"id": "r1", "shape": "rectangle", "x": 0, "y": 0, "width": 50, "height": 50}
    recipe = read_document(document(100, 100, regions=[region], layers=BLUR_OUTSIDE))
    results = run_batch(recipe, [folder / "dog.jpg"], tmp_path / "out", "png", faces=False)
    assert results[0].faces == 1 and results[0].error is None


def test_cli_lists_the_effects(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["effects"]) == 0
    assert "pixelate    2 to 120 px" in capsys.readouterr().out


def test_cli_finds_a_face(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["faces", str(SAMPLES / "cat.jpg")]) == 0
    assert capsys.readouterr().out.startswith("r1: x=")


def test_cli_exports_a_project_in_the_format_of_its_extension(
    project: Path, tmp_path: Path
) -> None:
    out = tmp_path / "edited.webp"
    assert main(["export", str(project), "-o", str(out)]) == 0
    with Image.open(out) as saved:
        assert saved.format == "WEBP"


def test_cli_batch_reports_each_photo_and_fails_when_one_is_skipped(
    project: Path, folder: Path, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["batch", str(project), str(folder), "-o", str(tmp_path / "out")]) == 1
    out = capsys.readouterr().out
    assert "[1/3] broken.jpg: skipped" in out
    assert "Done: 2 saved, 1 skipped." in out


def test_cli_explains_a_missing_file(capsys: pytest.CaptureFixture[str], tmp_path: Path) -> None:
    assert main(["export", str(tmp_path / "missing.masklight"), "-o", "x.png"]) == 1
    assert capsys.readouterr().err.startswith("masklight: ")
