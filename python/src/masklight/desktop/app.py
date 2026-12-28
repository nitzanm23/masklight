"""The desktop app: a native window that shows the editor and gives it the DesktopApi.

The editor is the same TypeScript page as the website, built into the ui/ folder next to this
file. pywebview shows it in the system's own web view (WebKit on macOS, Edge WebView2 on
Windows) and serves it from a small local server, so its scripts load the way they do on the
website. The editor calls this file's DesktopApi through window.pywebview.api.

    masklight-desktop                     open the app
    masklight-desktop trip.masklight      open the app with a project or a photo
    masklight-desktop --self-test         check the engine and the bundled editor, then exit
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any

from .. import __version__
from .api import DesktopApi

UI = Path(__file__).parent / "ui"
# The app icon, for the Dock when MaskLight runs from the source, and for Linux windows.
ICON = Path(__file__).parent / "icon.png"


def data_dir(platform: str = sys.platform, home: Path | None = None) -> Path:
    """Where the app keeps the editor's settings, in each system's usual place."""
    home = home or Path.home()
    if platform == "darwin":
        return home / "Library" / "Application Support" / "MaskLight"
    if platform == "win32":
        return Path(os.environ.get("APPDATA") or home / "AppData" / "Roaming") / "MaskLight"
    return Path(os.environ.get("XDG_CONFIG_HOME") or home / ".config") / "masklight"


class WindowDialogs:
    """The native file dialogs of the pywebview window."""

    def __init__(self) -> None:
        self.window: Any = None

    def _ask(self, kind: Any, **options: Any) -> Path | None:
        chosen = self.window.create_file_dialog(kind, **options)
        # Open and folder dialogs return a list of paths, while some systems return the save
        # dialog's path as plain text.
        if not chosen:
            return None
        return Path(chosen if isinstance(chosen, str) else chosen[0])

    def open_file(self, file_types: tuple[str, ...]) -> Path | None:
        """Ask for one photo or project."""
        import webview

        return self._ask(webview.FileDialog.OPEN, file_types=file_types)

    def save_file(self, name: str, file_types: tuple[str, ...]) -> Path | None:
        """Ask where to save, with this name filled in."""
        import webview

        return self._ask(webview.FileDialog.SAVE, save_filename=name, file_types=file_types)

    def choose_folder(self) -> Path | None:
        """Ask for a folder."""
        import webview

        return self._ask(webview.FileDialog.FOLDER)

    def notify(self, event: str, data: dict[str, Any]) -> None:
        """Send an event to the editor, which listens for masklight:<event> on window."""
        detail = json.dumps(data)
        self.window.evaluate_js(
            f"window.dispatchEvent(new CustomEvent('masklight:{event}', {{ detail: {detail} }}))"
        )


def brand_macos() -> bool:
    """Give MaskLight its own name and icon on macOS when it runs from the source.

    The built app gets both from its bundle (packaging/masklight.spec). Run as
    masklight-desktop, it is the Python program itself, so macOS would show Python's rocket in
    the Dock and "Python" in the menu bar. AppKit and Foundation come with pywebview on macOS.
    Returns whether anything was changed.
    """
    if sys.platform != "darwin" or getattr(sys, "frozen", False):
        return False
    try:
        from AppKit import NSApplication, NSImage
        from Foundation import NSBundle
    except ImportError:
        return False
    # The menu bar reads the name when the application starts, so it is set first.
    info = NSBundle.mainBundle().infoDictionary()
    if info is not None:
        info["CFBundleName"] = "MaskLight"
    image = NSImage.alloc().initWithContentsOfFile_(str(ICON))
    if image is not None:
        NSApplication.sharedApplication().setApplicationIconImage_(image)
    return True


def main(argv: list[str] | None = None) -> int:
    """Start the desktop app, or run its self-test, and return the exit code."""
    parser = argparse.ArgumentParser(prog="masklight-desktop", description="MaskLight")
    parser.add_argument("path", nargs="?", type=Path, help="a photo or project to open")
    parser.add_argument("--version", action="version", version=f"MaskLight {__version__}")
    parser.add_argument("--self-test", action="store_true", help="check the app, then exit")
    parser.add_argument("--debug", action="store_true", help="open the web inspector")
    parser.add_argument("--ui", help="load the editor from this address, such as a dev server")
    # macOS passes -psn_... when an app is opened from Finder, which argparse would reject.
    args, _ = parser.parse_known_args(argv)

    if args.self_test:
        from .selftest import run

        return run(UI)

    import webview

    entry = args.ui or str(UI / "index.html")
    if not args.ui and not (UI / "index.html").exists():
        print("The editor is not built. Run npm run build:desktop first.", file=sys.stderr)
        return 1
    brand_macos()
    dialogs = WindowDialogs()
    start_with = args.path if args.path and args.path.exists() else None
    api = DesktopApi(dialogs, dialogs.notify, start_with, data_dir() / "settings.json")
    dialogs.window = webview.create_window(
        "MaskLight",
        entry,
        js_api=api,
        width=1360,
        height=860,
        min_size=(960, 640),
        background_color="#0b0d12",
    )
    # The icon here is for Linux. macOS and Windows take theirs from the app or brand_macos().
    webview.start(debug=args.debug, http_server=True, icon=str(ICON))
    return 0


if __name__ == "__main__":
    sys.exit(main())
