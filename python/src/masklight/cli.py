"""The masklight command: find faces, export a project, or edit a whole folder like a project.

    masklight faces photo.jpg
    masklight export trip.masklight -o trip.png
    masklight batch trip.masklight photos/ -o edited/ --format jpeg
    masklight effects

Each command prints one line per result and exits with 1 when something fails, so it also
works in scripts.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from . import __version__
from .batch import Result, find_photos, run_batch
from .detect import face_regions
from .effects import SETTINGS
from .images import FORMATS, WORKING_SIDE, Format, decode, encode, resize
from .project import read_project
from .render import render


def faces(path: Path) -> int:
    """Print the faces in a photo, one per line, in pixels of the full photo."""
    image = decode(path.read_bytes())
    working = resize(image, WORKING_SIDE)
    regions = face_regions(working, image.shape[1] / working.shape[1])
    if not regions:
        print(f"No faces found in {path.name}.")
        return 0
    for region in regions:
        print(
            f"{region.id}: x={region.x:.0f} y={region.y:.0f} "
            f"{region.width:.0f} x {region.height:.0f} px"
        )
    return 0


def export(project: Path, output: Path, fmt: Format | None) -> int:
    """Draw a project's edits on its full-size photo and save it."""
    saved = read_project(project.read_bytes())
    chosen = fmt or format_for(output)
    output.write_bytes(encode(render(saved.image, saved.document), chosen))
    print(f"Saved {output}")
    return 0


def batch(project: Path, folder: Path, output: Path, fmt: Format, keep_regions: bool) -> int:
    """Edit every photo in a folder with a project's layers."""
    recipe = read_project(project.read_bytes()).document
    photos = find_photos(folder)
    if not photos:
        print(f"No photos in {folder}.")
        return 1

    def report(number: int, result: Result) -> None:
        if result.error:
            print(f"[{number}/{len(photos)}] {result.source.name}: skipped, {result.error}")
        else:
            print(f"[{number}/{len(photos)}] {result.source.name} -> {result.output}")

    results = run_batch(recipe, photos, output, fmt, faces=not keep_regions, progress=report)
    failed = sum(1 for result in results if result.error)
    print(f"Done: {len(results) - failed} saved, {failed} skipped.")
    return 1 if failed else 0


def effects() -> int:
    """List the effects with the range of their amount."""
    for name, setting in SETTINGS.items():
        unit = f" {setting.unit}" if setting.unit else ""
        print(f"{name:<11} {setting.low} to {setting.high}{unit}, starts at {setting.default}")
    return 0


def format_for(path: Path) -> Format:
    """The image format a file name asks for, from its extension. PNG when it is unclear."""
    suffix = path.suffix.lower()
    if suffix in (".jpg", ".jpeg"):
        return "jpeg"
    if suffix == ".webp":
        return "webp"
    return "png"


def parser() -> argparse.ArgumentParser:
    """The masklight command with its four subcommands."""
    root = argparse.ArgumentParser(prog="masklight", description=__doc__.splitlines()[0])
    root.add_argument("--version", action="version", version=f"MaskLight {__version__}")
    commands = root.add_subparsers(dest="command", required=True)

    found = commands.add_parser("faces", help="find the faces in a photo")
    found.add_argument("photo", type=Path)

    single = commands.add_parser("export", help="save a project's photo with its edits")
    single.add_argument("project", type=Path)
    single.add_argument("-o", "--output", type=Path, required=True)
    single.add_argument("--format", choices=FORMATS, help="defaults to the output's extension")

    many = commands.add_parser("batch", help="edit a folder of photos with a project's layers")
    many.add_argument("project", type=Path)
    many.add_argument("folder", type=Path)
    many.add_argument("-o", "--output", type=Path, required=True)
    many.add_argument("--format", choices=FORMATS, default="jpeg")
    many.add_argument(
        "--keep-regions",
        action="store_true",
        help="use the project's regions, scaled to each photo, instead of finding new faces",
    )

    commands.add_parser("effects", help="list the effects and their amounts")
    return root


def main(argv: list[str] | None = None) -> int:
    """Run the command and return its exit code: 0 on success, 1 on an error."""
    args = parser().parse_args(argv)
    try:
        if args.command == "faces":
            return faces(args.photo)
        if args.command == "export":
            return export(args.project, args.output, args.format)
        if args.command == "batch":
            return batch(args.project, args.folder, args.output, args.format, args.keep_regions)
        return effects()
    except (OSError, ValueError) as error:
        print(f"masklight: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
