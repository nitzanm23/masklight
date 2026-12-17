# masklight

The engine and the desktop app of [MaskLight](https://github.com/nitzanm23/masklight). A photo
gets regions (rectangles and ellipses, with soft edges) and a stack of effect layers. Each layer
works everywhere, inside the regions or outside them. The same code runs in the desktop app, in
the browser through Pyodide, and from the command line.

```bash
pip install "./python[full]"
masklight faces portrait.jpg
masklight export portrait.masklight -o portrait.webp
masklight batch portrait.masklight ~/Pictures/trip -o ~/Pictures/trip-edited
```

```python
from pathlib import Path

from masklight.session import Session

session = Session()
info = session.open_photo("portrait.jpg", Path("portrait.jpg").read_bytes())
faces = session.find_faces()
document = {
    "format": "masklight",
    "version": 1,
    "width": info["width"],
    "height": info["height"],
    "regions": faces,
    "layers": [{"id": "l1", "effect": "pixelate", "amount": 28, "area": "outside"}],
}
Path("portrait-edited.png").write_bytes(session.export(document, "png"))
```

| Module               | What it does                                                           | Needs          |
| -------------------- | ---------------------------------------------------------------------- | -------------- |
| `effects.py`         | The eight effects, written with NumPy arrays, and their amount ranges  | NumPy          |
| `regions.py`         | Region shapes, and the soft 0 to 1 weights inside or outside them      | NumPy          |
| `document.py`        | The document JSON shared with the editor, read and checked strictly    | NumPy          |
| `render.py`          | Draws the layers in order, at any size of the photo                    | NumPy          |
| `detect.py`          | Faces with four Haar cascades, turned into soft ellipse regions        | OpenCV         |
| `images.py`          | Reading photos upright, scaling to 1280 px, and saving PNG, JPEG, WebP | Pillow         |
| `project.py`         | `.masklight` files: a ZIP with the edits and the untouched photo       | NumPy          |
| `session.py`         | The calls the editor makes, the same on the desktop and in a browser   | OpenCV, Pillow |
| `batch.py`, `cli.py` | One project's layers over a whole folder, and the `masklight` command  | OpenCV, Pillow |
| `desktop/`           | The pywebview window, file dialogs, and a self-test for the installer  | pywebview      |

Only NumPy is required. `[full]` adds OpenCV and Pillow, and `[desktop]` adds pywebview for the
app window. OpenCV stays below 5, since OpenCV 5 removed `CascadeClassifier`.

```bash
pip install -e ".[dev]"
pytest && ruff check . && ruff format --check . && mypy
```
