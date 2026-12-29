"""The desktop API with fake dialogs, and the self-test of a packaged app."""

from __future__ import annotations

import shutil
import sys
from pathlib import Path
from typing import Any

import pytest
from PIL import Image

import masklight
from masklight.desktop.api import DesktopApi, from_text, to_text
from masklight.desktop.app import ICON, brand_macos, data_dir
from masklight.desktop.selftest import run

from helpers import SAMPLES, document


class FakeDialogs:
    """Dialogs that answer from a list instead of asking, and remember what they were asked."""

    def __init__(self, *answers: Path | None) -> None:
        self.answers = list(answers)
        self.asked: list[str] = []
        self.types: list[tuple[str, ...]] = []

    def _next(self, kind: str) -> Path | None:
        self.asked.append(kind)
        return self.answers.pop(0)

    def open_file(self, file_types: tuple[str, ...]) -> Path | None:
        self.types.append(file_types)
        return self._next("open")

    def save_file(self, name: str, file_types: tuple[str, ...]) -> Path | None:
        self.types.append(file_types)
        self.asked.append(f"suggested {name}")
        return self._next("save")

    def choose_folder(self) -> Path | None:
        return self._next("folder")


def opened(api: DesktopApi) -> dict[str, Any]:
    info = api.open_photo("person.jpg", to_text((SAMPLES / "person.jpg").read_bytes()))
    return document(
        info["width"],
        info["height"],
        layers=[{"id": "l1", "effect": "negative", "amount": 100, "area": "everywhere"}],
    )


def test_base64_travels_both_ways() -> None:
    assert from_text(to_text(b"\x00\xffMaskLight")) == b"\x00\xffMaskLight"


def test_a_chosen_photo_opens_and_a_cancelled_dialog_does_nothing() -> None:
    api = DesktopApi(FakeDialogs(SAMPLES / "dog.jpg", None))
    opened = api.choose_photo()
    assert opened is not None and opened["name"] == "dog.jpg"
    assert api.choose_photo() is None


def test_errors_come_back_as_messages_not_exceptions() -> None:
    api = DesktopApi(FakeDialogs())
    assert api.preview(document(10, 10)) == {"error": "Open a photo first."}
    assert "not a photo" in api.open_photo("x.jpg", to_text(b"nope"))["error"]


def test_save_asks_once_then_saves_to_the_same_file(tmp_path: Path) -> None:
    target = tmp_path / "portrait.masklight"
    dialogs = FakeDialogs(target)
    api = DesktopApi(dialogs)
    doc = opened(api)
    assert api.save_project(doc) == {"path": str(target), "name": "portrait.masklight"}
    first = target.stat().st_mtime_ns
    assert api.save_project(doc) is not None
    assert dialogs.asked == ["suggested person.masklight", "save"]
    assert target.stat().st_mtime_ns >= first


def test_opening_a_project_file_remembers_where_it_lives(tmp_path: Path) -> None:
    project = tmp_path / "saved.masklight"
    api = DesktopApi(FakeDialogs(project, project))
    api.save_project(opened(api))
    reopened = api.choose_photo()
    assert reopened is not None and reopened["document"]["layers"][0]["effect"] == "negative"


def test_export_suggests_a_name_and_saves_full_size(tmp_path: Path) -> None:
    dialogs = FakeDialogs(tmp_path / "out.png")
    api = DesktopApi(dialogs)
    saved = api.export_image(opened(api), "png")
    assert saved == {"path": str(tmp_path / "out.png"), "name": "out.png"}
    assert dialogs.asked[0] == "suggested person-masklight.png"
    assert api.export_image(opened(api), "gif") == {
        "error": "The format is one of png, jpeg, webp."
    }


def test_a_batch_reports_progress_for_each_photo(tmp_path: Path) -> None:
    photos = tmp_path / "in"
    photos.mkdir()
    for name in ("cat.jpg", "dog.jpg"):
        shutil.copy(SAMPLES / name, photos / name)
    events: list[tuple[str, dict[str, Any]]] = []
    api = DesktopApi(FakeDialogs(photos, tmp_path / "out"), lambda e, d: events.append((e, d)))
    result = api.run_batch(opened(api), "jpeg", True)
    assert result == {"saved": 2, "skipped": [], "folder": str(tmp_path / "out")}
    assert [d["done"] for _, d in events] == [1, 2]
    assert events[0] == ("batch", {"done": 1, "total": 2, "name": "cat.jpg"})


def test_the_app_can_start_with_a_file() -> None:
    api = DesktopApi(FakeDialogs(), start_with=SAMPLES / "cat.jpg")
    started = api.startup()
    assert started is not None and started["name"] == "cat.jpg"
    assert api.startup() is None


def test_self_test_passes_with_the_editor_and_the_sample(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    ui = tmp_path / "ui"
    (ui / "samples").mkdir(parents=True)
    (ui / "index.html").write_text("<!doctype html>")
    Image.open(SAMPLES / "person.jpg").save(ui / "samples" / "person.webp")
    assert run(ui) == 0
    assert "FAILED" not in capsys.readouterr().out


def test_self_test_fails_without_the_editor(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert run(tmp_path) == 1
    assert "FAILED  editor page" in capsys.readouterr().out


def test_versions_list_python_and_the_libraries() -> None:
    found = DesktopApi(FakeDialogs()).versions()
    assert found["masklight"] == masklight.__version__
    assert {"python", "numpy", "pillow", "opencv"} <= set(found)


def test_the_app_icon_ships_with_the_package() -> None:
    with Image.open(ICON) as icon:
        assert icon.size == (512, 512) and icon.mode == "RGBA"


def test_macos_branding_leaves_other_systems_alone(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(sys, "platform", "linux")
    assert brand_macos() is False
    # A built app already has its name and icon from its bundle.
    monkeypatch.setattr(sys, "platform", "darwin")
    monkeypatch.setattr(sys, "frozen", True, raising=False)
    assert brand_macos() is False


def test_the_dialogs_name_their_file_types_in_the_editors_language() -> None:
    dialogs = FakeDialogs(None, None, None)
    api = DesktopApi(dialogs)
    api.choose_photo()
    api.set_language("he")
    api.choose_photo()
    api.set_language("xx")  # unknown, so the dialogs stay in Hebrew
    api.save_project(document(10, 10))
    assert dialogs.types[0] == (
        "Photos (*.jpg;*.jpeg;*.png;*.webp)",
        "MaskLight projects (*.masklight)",
    )
    assert dialogs.types[1][0].startswith("תמונות")
    assert dialogs.types[2] == ("פרויקטים של MaskLight (*.masklight)",)


def test_settings_last_between_launches(tmp_path: Path) -> None:
    file = tmp_path / "MaskLight" / "settings.json"
    api = DesktopApi(FakeDialogs(), settings_file=file)
    assert api.settings() == {}
    api.save_setting("masklight:lang:v1", "he")
    api.save_setting("masklight:settings:v1", '{"format":"webp"}')
    api.save_setting("too-long", "x" * 1000)
    again = DesktopApi(FakeDialogs(), settings_file=file)
    assert again.settings() == {
        "masklight:lang:v1": "he",
        "masklight:settings:v1": '{"format":"webp"}',
    }


def test_damaged_settings_start_empty(tmp_path: Path) -> None:
    file = tmp_path / "settings.json"
    file.write_text("[not settings")
    assert DesktopApi(FakeDialogs(), settings_file=file).settings() == {}
    file.write_text('["a list"]')
    assert DesktopApi(FakeDialogs(), settings_file=file).settings() == {}


def test_settings_live_where_each_system_keeps_them(monkeypatch: pytest.MonkeyPatch) -> None:
    home = Path("/home/nm")
    monkeypatch.delenv("APPDATA", raising=False)
    monkeypatch.delenv("XDG_CONFIG_HOME", raising=False)
    assert data_dir("darwin", home) == home / "Library/Application Support/MaskLight"
    assert data_dir("win32", home) == home / "AppData/Roaming/MaskLight"
    assert data_dir("linux", home) == home / ".config/masklight"
    monkeypatch.setenv("APPDATA", "/appdata")
    assert data_dir("win32", home) == Path("/appdata/MaskLight")
