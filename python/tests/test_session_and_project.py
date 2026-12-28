"""The session the editor drives, and project files."""

from __future__ import annotations

import io
import json
import zipfile

import pytest
from PIL import Image

from masklight.document import read_document
from masklight.images import decode, encode
from masklight.project import read_project, write_project
from masklight.session import Session

from helpers import document


@pytest.fixture
def session(person_bytes: bytes) -> Session:
    opened = Session()
    opened.open_photo("person.jpg", person_bytes)
    return opened


def test_opening_reports_the_full_size(person_bytes: bytes) -> None:
    info = Session().open_photo("person.jpg", person_bytes)
    image = Image.open(io.BytesIO(person_bytes))
    assert info == {"name": "person.jpg", "width": image.width, "height": image.height}


def test_the_portrait_has_one_face_in_pixels_of_the_original(session: Session) -> None:
    faces = session.find_faces()
    assert len(faces) == 1
    face = faces[0]
    assert face["id"] == "r1" and face["shape"] == "ellipse"
    assert session.photo is not None
    width = session.photo.image.shape[1]
    # The face is near the middle of the photo, measured on the full size and not the working copy.
    assert 0.3 * width < face["x"] + face["width"] / 2 < 0.7 * width


def test_new_faces_continue_the_ids(session: Session) -> None:
    assert session.find_faces(first_id=4)[0]["id"] == "r4"


def test_previews_and_exports_are_images(session: Session) -> None:
    assert session.photo is not None
    height, width = session.photo.image.shape[:2]
    doc = document(
        width, height, layers=[{"id": "l1", "effect": "sepia", "amount": 80, "area": "everywhere"}]
    )
    preview = Image.open(io.BytesIO(session.preview(doc)))
    assert preview.format == "JPEG" and max(preview.size) == 1280
    exported = Image.open(io.BytesIO(session.export(doc, "webp")))
    assert exported.format == "WEBP" and exported.size == (width, height)


def test_thumbnails_cover_every_effect(session: Session) -> None:
    thumbnails = session.thumbnails()
    assert set(thumbnails) == {
        "blur",
        "pixelate",
        "grayscale",
        "sepia",
        "brightness",
        "contrast",
        "saturation",
        "negative",
    }
    assert Image.open(io.BytesIO(thumbnails["blur"])).size == (160, 160)


def test_edits_for_another_size_are_refused(session: Session) -> None:
    with pytest.raises(ValueError, match="different size"):
        session.preview(document(10, 10))


def test_nothing_works_before_a_photo_is_open() -> None:
    with pytest.raises(ValueError, match="Open a photo first"):
        Session().find_faces()


def test_a_file_that_is_not_a_photo_is_refused() -> None:
    with pytest.raises(ValueError, match="not a photo"):
        Session().open_photo("notes.txt", b"hello")


def test_a_project_keeps_the_photo_bytes_and_the_edits(person_bytes: bytes) -> None:
    width, height = decode(person_bytes).shape[1::-1]
    doc = read_document(
        document(
            width,
            height,
            regions=[
                {
                    "id": "r1",
                    "shape": "ellipse",
                    "x": 10,
                    "y": 20,
                    "width": 300,
                    "height": 400,
                    "feather": 12,
                }
            ],
        )
    )
    saved = write_project("trip/person.jpg", person_bytes, doc)
    project = read_project(saved)
    assert project.name == "person.jpg"
    assert project.photo == person_bytes
    assert project.document == doc


def test_a_project_opens_into_the_session(session: Session, person_bytes: bytes) -> None:
    assert session.photo is not None
    height, width = session.photo.image.shape[:2]
    saved = session.save_project(document(width, height))
    reopened = Session().open_project(saved)
    assert reopened["name"] == "person.jpg"
    assert reopened["document"]["width"] == width


def build(entries: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, data in entries.items():
            archive.writestr(name, data)
    return buffer.getvalue()


@pytest.mark.parametrize(
    ("data", "message"),
    [
        (b"not a zip", "not a MaskLight project"),
        (build({"other.txt": b"x"}), "not a MaskLight project"),
        (build({"manifest.json": b"{oops"}), "manifest is damaged"),
        (
            build(
                {"manifest.json": json.dumps({"kind": "masklight-project", "version": 9}).encode()}
            ),
            "newer version",
        ),
        (
            build(
                {
                    "manifest.json": json.dumps(
                        {"kind": "masklight-project", "version": 1, "photo": "photo.jpg"}
                    ).encode()
                }
            ),
            "photo is missing",
        ),
    ],
)
def test_damaged_projects_explain_the_problem(data: bytes, message: str) -> None:
    with pytest.raises(ValueError, match=message):
        read_project(data)


def test_a_project_for_another_photo_size_is_refused(person_bytes: bytes) -> None:
    doc = read_document(document(10, 10))
    small = encode(decode(person_bytes)[:20, :20], "png")
    with pytest.raises(ValueError, match="do not match"):
        read_project(write_project("tiny.png", small, doc))
