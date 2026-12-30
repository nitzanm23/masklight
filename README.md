<a id="top"></a>

<div align="center">

  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/logo-dark.svg" />
    <img src="./public/brand/logo.svg" alt="MaskLight logo" width="420" />
  </picture>

  <h1>💡 MaskLight</h1>

  <h3>A desktop photo editor that finds the faces, draws a soft region around each one, and stacks effect layers inside or outside them. One Python engine runs the desktop app, the web app, and the command line.</h3>

  <p>
    <a href="https://nitzanm23.github.io/masklight/">
      <img src="https://img.shields.io/badge/🌐_Live_Demo-Visit-4CAF50?style=for-the-badge" alt="Open the live demo" />
    </a>
    <a href="https://github.com/nitzanm23/masklight/releases/latest">
      <img src="https://img.shields.io/badge/⬇️_Download-macOS_&_Windows-FFB547?style=for-the-badge" alt="Download the desktop app" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white" alt="Python" />
    <img src="https://img.shields.io/badge/NumPy-013243?logo=numpy&logoColor=white" alt="NumPy" />
    <img src="https://img.shields.io/badge/OpenCV-5C3EE8?logo=opencv&logoColor=white" alt="OpenCV" />
    <img src="https://img.shields.io/badge/Pillow-3776AB?logo=python&logoColor=white" alt="Pillow" />
    <img src="https://img.shields.io/badge/pywebview-3776AB?logo=python&logoColor=white" alt="pywebview" />
    <img src="https://img.shields.io/badge/PyInstaller-3776AB?logo=python&logoColor=white" alt="PyInstaller" />
    <img src="https://img.shields.io/badge/Pyodide-654FF0?logo=webassembly&logoColor=white" alt="Pyodide" />
    <img src="https://img.shields.io/badge/React-149ECA?logo=react&logoColor=white" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/shadcn%2Fui-000000?logo=shadcnui&logoColor=white" alt="shadcn/ui" />
    <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tests-pytest_+_Vitest-0A9EDC?logo=pytest&logoColor=white" alt="Tested with pytest and Vitest" />
    <a href="https://github.com/nitzanm23/masklight/actions/workflows/ci.yml">
      <img src="https://github.com/nitzanm23/masklight/actions/workflows/ci.yml/badge.svg" alt="CI status" />
    </a>
  </p>

</div>

<p align="center">
  <img src="./docs/demo.gif" alt="MaskLight demo: the portrait opens, OpenCV loads and finds the face, a pixelate layer is added outside it and its amount dragged up, a black and white layer is added, and the before and after seam is dragged across the photo" width="640" />
</p>

---

## 🎯 Overview

**MaskLight** is a photo editor for the parts of a photo that matter. Open a photo and it finds the faces, each one becoming an oval region with a soft edge. Then you stack layers: each layer is one effect (blur, pixelate, black and white, sepia, brightness, contrast, saturation, or negative) with one amount, working outside the regions, inside them, or everywhere.

It is the next step after [HaarLine](https://github.com/nitzanm23/haarline), which showed the effects in a Jupyter notebook. HaarLine changed a photo around hard rectangles, one effect at a time. MaskLight is a full application around the same idea: many regions with soft edges, many layers, projects you can save and open again, undo, full-size export, a whole folder at a time, and installers for macOS and Windows.

All of it is one Python package. The [desktop app](#-getting-started) shows an editor built with React and TypeScript in a pywebview window and calls the package directly. The [web app](https://nitzanm23.github.io/masklight/app/) shows the same editor and calls the same package in the browser through Pyodide. The `masklight` command line uses it for scripts.

> **Scope:** A portfolio demonstration. The installers are not signed with a paid Apple or Microsoft certificate yet, so the first launch needs one extra click (the [product page](https://nitzanm23.github.io/masklight/#download) shows how). Haar cascades expect a face looking at the camera. Photos stay on your computer, in the desktop app and in the browser alike.

---

## 🧭 How It Works

1. **Open a photo:** Choose **Open**, drop a photo or a `.masklight` project on the window, or try one of the four samples. A new photo starts with its faces already found.
2. **Shape the regions:** Drag a region to move it, or drag one of its eight handles to resize it. In the panel, switch it between an ellipse and a rectangle and set its **Soft edge**. Draw more with the rectangle and ellipse tools (Shift draws a circle or a square), or press **Find faces** again.
3. **Stack the layers:** Choose an effect under **Add an effect**. It starts outside the regions at its usual amount. Set the **Amount**, choose **Outside**, **Inside**, or **Everywhere**, pick which regions it uses, hide it, or move it up and down. The top layer is drawn last.
4. **Look closer and compare:** The view bar zooms in and out, and its fit button switches between fitting the photo to the window and its actual size (0 and 1). **Compare** (or C) shows the original photo under a seam of light. Drag the seam, or move it with the arrow keys.
5. **Save and export:** **Save** writes a `.masklight` project with the untouched photo inside. **Export** draws every visible layer on the full-size photo as PNG, JPEG, or WebP.
6. **A folder at a time (desktop):** **More → Edit a folder of photos** applies this photo's layers to every photo in a folder, finding the faces in each one or keeping your regions scaled to each photo's size.

---

## ✨ Features

- **Faces found for you:** Four Haar cascades from OpenCV (human face, human profile, cat face, cat face extended) run on every photo, and the strongest match wins. Each face becomes an ellipse a little larger and taller than the box OpenCV found, with a soft edge.
- **Soft regions:** Every region fades in from its edge over a distance you choose, so an effect never stops at a hard line. Overlapping regions join.
- **Eight effects, written by hand:** Blur, pixelate, black and white, sepia, brightness, contrast, saturation, and negative are NumPy array math. No effect comes from an image library.
- **Layers:** Up to 32, each with its own effect, amount, area, regions, and visibility. They draw in order, so black and white over a blur is not the same as a blur over black and white.
- **Undo for everything:** Every change is one step, and a whole slider drag or region drag is one step too.
- **Projects:** A `.masklight` file is a ZIP with the original photo, byte for byte, and the edits as JSON. Double-click one to open it in the desktop app.
- **Full-size export:** Editing uses a copy 1280 pixels on its long side, so sliders answer at once. Export draws the same layers on the full photo, with every distance scaled to match.
- **Batch editing:** The desktop app edits a whole folder with one photo's layers and reports each photo as it goes. The `masklight batch` command does the same in a script.
- **The same editor everywhere:** The desktop app and the web app are one TypeScript page. Only the engine behind it changes.
- **Liquid Glass design:** Floating glass panels blur and tint a glow made from the photo's own colors, so the window takes on the color of each photo.
- **English and Hebrew:** The product page, the web app, and the desktop app all come in both languages, with a Hebrew product page at [`/he/`](https://nitzanm23.github.io/masklight/he/) and a right to left editor. A first visit follows the browser's or the system's language, a language picked in the header or in More is remembered, switching in More keeps the open photo with its edits and their history, and the Windows installer speaks Hebrew on a Hebrew Windows.
- **Accessible:** Real buttons, sliders, and radio groups, keyboard shortcuts for every tool, regions you can move with the arrow keys, visible focus, and reduced motion respected.

---

## 🧠 Technical Highlights

- **One `Session`, two bridges:** `session.py` holds the open photo and every call the editor makes. The desktop app exposes it through pywebview's `js_api`, with bytes sent as base64. The web app runs it in a Web Worker with Pyodide. The editor sees one `Engine` interface with two classes behind it, `DesktopEngine` and `BrowserEngine`.
- **One document format:** The editor and Python share one JSON document: regions in pixels of the original photo, and layers. Python reads it strictly and explains any problem in plain words, such as "Layer 2 uses a region that does not exist: r4."
- **Soft masks as weights:** Each region becomes weights from 0 to 1, measured from the pixel centers and computed only inside the region's bounding box. Regions join by taking the maximum, and outside is one minus that. A layer then mixes the effect with the photo by those weights.
- **A summed-area table for the blur:** Any square's total is four lookups, so a 60 pixel blur costs the same as a 1 pixel one. Pixelation adds up every block with `np.add.reduceat`. Both are checked against plain loops, pixel for pixel.
- **Distances follow the photo:** A 16 pixel blur on the full photo is a smaller blur on the 1280 pixel preview, so the preview always looks like the export.
- **One preview at a time:** While Python draws a preview, new changes only mark the document as changed. When the preview finishes, one more is drawn with the latest document. A fast slider never builds a queue.
- **Undo by keeping documents:** Every change makes a new document object and leaves the old one as it was, so the history is a list of documents. Changes with the same key, such as `amount:l2`, join into one step.
- **One build, two engines:** The desktop build sets `__DESKTOP__`, so Vite leaves Pyodide out of the desktop app completely, and the website's build leaves out the pywebview code.
- **Installers built in CI:** On a version tag, GitHub Actions builds the app with PyInstaller on macOS (Apple silicon and Intel) and Windows, runs `--self-test` on each build (open a sample, find its face, render, export), then makes the `.dmg` images and an Inno Setup installer and publishes a release.
- **Haar cascades need OpenCV 4:** OpenCV 5 removed `CascadeClassifier`, so `masklight[full]` pins OpenCV below 5.
- **Self-hosted Python for the web:** Pyodide comes from npm, and the NumPy, Pillow, and OpenCV wheels are checked against the SHA-256 in Pyodide's lock file, then served from the site itself. OpenCV (11 MB) loads only for the first face search.
- **React over an imperative stage:** The editor's state and commands live in one store (`store.ts`), which publishes an immutable snapshot after every change. The React components read it through `useSyncExternalStore` and render nothing else, so what the screen shows is always the document. The stage stays outside React: it draws the photo and its regions with pointer math of its own, and the store tells it what to show.
- **shadcn/ui on the editor's own look:** The rows of regions and layers are an accordion, the segmented buttons a toggle group, the sliders, tabs, dialogs, and the More menu Radix primitives, so arrow keys, focus, and screen reader names come with them. Their styles are rewritten in Tailwind on the same tokens as the product page, so the editor looks exactly as it did before React.
- **One page source, typed messages:** `index.html` is the English product page and marks its text with `data-i18n` keys. A Vite plugin (`scripts/hebrew-page.ts`) builds `/he/` from the finished English page with the Hebrew from `src/i18n/page-he.ts`, sets it right to left, and fails the build if a key has no Hebrew. The editor renders its words from typed English and Hebrew catalogs (`src/i18n/messages.ts`), so TypeScript checks that both languages take the same values. Switching language is one more render.
- **The engine stays in English:** Python writes its errors in English, for the command line and the package. The editor translates the ones a person can meet, and a test fails if Python stops writing one of them word for word.
- **Right to left by logical sides:** The editor's panels swap sides through Tailwind's `start-` and `end-` utilities, and Radix's direction provider turns the sliders, menus, and arrow keys around, while the photo, its regions, and the compare seam stay left to right. Signed amounts such as "-35" are isolated so they keep their order in Hebrew. Heebo follows Geist in the font stack and downloads only where Hebrew shows.
- **Settings that last in the desktop app:** pywebview's local server starts on a new port each launch, and the web view's storage belongs to the address, so the desktop app keeps the editor's settings (the language, the export format) in a file in the user's settings folder, through `DesktopApi`. Its file dialogs name their file types in the editor's language.
- **A quiet console:** Pyodide makes a shared memory as it loads, for a sleep this project never uses, and browsers warn about that on any site that isn't cross-origin isolated, which GitHub Pages can't be. The build changes that one line so the memory is made on first use (`scripts/lazy-memory.mjs`, with a test).

---

## 🏗️ Architecture

```mermaid
flowchart LR
    package["python/src/masklight<br/>effects, regions, render,<br/>detect, projects, session"] --> desktop["masklight/desktop<br/>pywebview window, dialogs"]
    package --> worker["src/editor/engine/worker.ts<br/>Pyodide, NumPy, Pillow, OpenCV"]
    package --> cli["masklight<br/>command line, batch"]
    desktop --> editor["src/editor<br/>store, components, stage, history"]
    worker --> editor
    editor --> site["index.html<br/>product page, downloads"]
```

| Part                            | Responsibility                                                                | Runs on               |
| ------------------------------- | ----------------------------------------------------------------------------- | --------------------- |
| `python/src/masklight/`         | Effects, regions, documents, rendering, faces, photos, projects, batch, CLI   | Python 3.12+, Pyodide |
| `python/src/masklight/desktop/` | The pywebview window, its file dialogs, the API the editor calls, self-test   | macOS, Windows, Linux |
| `src/editor/`                   | The editor's store (its state and commands), the stage, history, model, keys  | Desktop app, browser  |
| `src/editor/components/`        | The React components: the bars, the panel, the welcome card, dialogs, message | Desktop app, browser  |
| `src/components/ui/`            | shadcn/ui components on Radix, restyled with Tailwind in the editor's look    | Desktop app, browser  |
| `src/editor/engine/`            | The engine interface, its desktop and browser classes, and the Pyodide worker | Desktop app, browser  |
| `src/i18n/`                     | The language machinery, the editor's messages, the Hebrew product page text   | Desktop app, browser  |
| `src/site/`                     | The product page's before and after, its Menu button, and its download button | Browser               |
| `packaging/`                    | The PyInstaller spec, app icons, the Windows installer, the macOS disk image  | GitHub Actions        |
| `scripts/`                      | The Hebrew product page, the Python runtime, the sample photos, build checks  | Node.js, Python       |

### Moving the editor to React (1.3.0)

Up to 1.2.0 the editor was plain TypeScript: an `Editor` class built every control with a small `h()` helper, and rebuilt or patched them by hand after each change. That worked, but the editor had become an app, with a panel, menus, dialogs, two layouts, and two languages, which is where teams reach for a component library. In 1.3.0 the interface moved to React, Tailwind CSS, and shadcn/ui, in steps that kept it working:

1. **The state left the DOM.** The `Editor` class became `EditorStore`, with the same commands and the same history, and a snapshot for the components to render.
2. **The controls became components,** one for each part of the window, built on shadcn/ui and Radix for keyboard and screen reader behavior.
3. **The styles moved to Tailwind** on the existing design tokens, checked against screenshots of the old editor in English and Hebrew, on a wide screen and a phone.
4. **The tests followed the person, not the markup.** The editor tests now find controls by role and name with Testing Library, so they would survive another rewrite.

The engines, the model, the history, the geometry, the stage, the keyboard shortcuts, and all of the Python stayed as they were, with their tests. The product page is still plain TypeScript and CSS, since it is a static page.

What changed for people: More opens as a menu under its button, the drop target speaks Hebrew too, and Compare turns off when another photo opens. The cost is in the download: the editor's JavaScript grows from about 20 KB to about 150 KB (gzipped), and Lighthouse's simulated mobile score for the editor page drops from 100 to about 95. Next to the Python runtime the web app then loads, which is several megabytes, the difference is small.

---

## 🧪 Testing

**99 Python tests** with pytest, and **94 TypeScript tests** with Vitest:

```bash
cd python && pytest    # the package and the desktop API
npm test               # the editor, the pages, and the package inside Pyodide
```

| File                                            | What it checks                                                                                                                                                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `python/tests/test_effects.py`                  | Blur and pixelate match plain loops pixel for pixel on a crop of a real photo. Every effect's range, zero, and extremes                                                                                                                                                  |
| `python/tests/test_regions.py`                  | Hard and soft edges, ellipses, regions past the edge of the photo, overlaps, inside and outside                                                                                                                                                                          |
| `python/tests/test_document_and_render.py`      | Documents in both directions, readable errors for bad ones, layer order, chosen regions, hidden layers, preview scaling                                                                                                                                                  |
| `python/tests/test_session_and_project.py`      | Opening, faces in pixels of the original, previews, exports, thumbnails, projects, and damaged project files                                                                                                                                                             |
| `python/tests/test_batch_and_cli.py`            | A folder with a broken file and hidden files, names never overwritten, faces or kept regions, every CLI command                                                                                                                                                          |
| `python/tests/test_desktop.py`                  | The desktop API with fake dialogs: cancel, save then save again, export names, batch progress, versions, the self-test, settings that last, file types in Hebrew                                                                                                         |
| `tests/python.test.ts`                          | The package inside Pyodide, in Node, with the web app's own wheels and glue code. The effect ranges match the editor's                                                                                                                                                   |
| `tests/lazy-memory.test.ts`                     | The change to Pyodide's shared memory, made against the real Pyodide file                                                                                                                                                                                                |
| `tests/editor.test.tsx`                         | The whole editor in happy-dom with a fake engine, found by role and name: faces, layers, undo, the slider's keys, a drag as one step, Delete, keys, saving, export, unsaved edits, the fit button, Home, About, Redo in More on a phone, Hebrew, and the switch in place |
| `tests/keys.test.ts`                            | Every keyboard shortcut on a Mac and elsewhere, keys left to text fields and buttons, the saved export format                                                                                                                                                            |
| `tests/engines.test.ts`                         | The browser engine with a fake worker, and the desktop engine with a fake pywebview API, base64, batch progress, and its settings                                                                                                                                        |
| `tests/model.test.ts`, `tests/geometry.test.ts` | Ids, layers, regions, soft edges, history, hit testing, dragging, zoom, and the download platform                                                                                                                                                                        |
| `tests/i18n.test.ts`                            | The Hebrew product page, the first visit script, how the editor picks its language, both catalogs, the engine's errors in Hebrew, the font preloads                                                                                                                      |
| `tests/pages.test.ts`                           | Both pages' heads, icons, the download links, the footer, and the same version in all three places                                                                                                                                                                       |
| `tests/menu.test.ts`                            | The Menu button on narrow screens: hidden without the script, opens with focus on the first link, closes on Escape, a link, or a click outside                                                                                                                           |

CI also runs Ruff and mypy in strict mode, and checks that the editor's list of sample photos matches `samples/`.

---

## 🧰 Tech Stack

- **Python 3.12+** with **NumPy** for the effects and masks, **OpenCV** (Haar cascades) for faces, and **Pillow** for files
- **pywebview 6** for the desktop window, **PyInstaller** for the app, **Inno Setup** for the Windows installer
- **pytest**, **Ruff**, and **mypy** (strict)
- **Pyodide 314** (Python 3.14 in WebAssembly) with **NumPy 2.4**, **Pillow 12**, and **OpenCV 4.11**, in a Web Worker
- **TypeScript 6.0 (strict)** and **Vite 8**
- **The editor:** **React 19**, **Tailwind CSS 4**, and **shadcn/ui** on **Radix**. **The product page:** plain TypeScript and CSS
- **Fonts:** Geist, and Heebo for Hebrew, self-hosted with Fontsource
- **Vitest** with **happy-dom** and **Testing Library**, **ESLint 10 + typescript-eslint** with the React hooks and JSX accessibility rules, **Prettier**
- **GitHub Actions:** Python checks, site checks, HTML validation, Lighthouse CI, GitHub Pages deployment, and release builds for macOS and Windows

---

## 📁 Project Structure

```text
masklight/
├── python/
│   ├── src/masklight/      # effects, regions, document, render, detect, images, project, session, batch, CLI
│   │   └── desktop/        # the pywebview app, its API for the editor, the self-test
│   ├── tests/              # pytest tests
│   └── pyproject.toml      # package, Ruff, mypy, pytest settings
├── samples/                # the original sample photos
├── index.html              # the product page: hero, how it works, the engine, downloads
├── app/index.html          # the editor, on the website and in the desktop app
├── src/
│   ├── editor/             # store, stage, model, history, geometry, keys, settings, files, main.tsx
│   │   ├── components/     # App, top bar, tool rail, view bar, panel, welcome card, dialogs, message
│   │   └── engine/         # the engine interface, the desktop and browser engines, the worker
│   ├── components/ui/      # shadcn/ui components: button, accordion, dialog, menu, slider, tabs, toggles
│   ├── lib/                # cn(), which joins Tailwind classes
│   ├── i18n/               # the language, the editor's messages, the Hebrew product page text
│   ├── site/               # the product page's script and its Menu button
│   ├── styles/             # tokens, the product page's base and site, editor.css (Tailwind), editor/stage.css
│   └── samples.json        # the sample photos and their sizes (generated)
├── packaging/              # PyInstaller spec, app icons, Inno Setup script, disk image script
├── scripts/                # hebrew-page.ts, prepare-python.mjs, lazy-memory.mjs, prepare_samples.py, verify-build.mjs
├── tests/                  # Vitest tests
├── docs/                   # demo GIF, screenshots, signatures
├── public/                 # logo, icons, samples, before and after, social preview, manifest, sitemap
└── .github/                # CI and release workflows, Dependabot, html-validate, and Lighthouse settings
```

---

## 🚀 Getting Started

### The desktop app

Download it from the [releases page](https://github.com/nitzanm23/masklight/releases/latest): a `.dmg` for macOS 14 or later (Apple silicon or Intel), or an installer for Windows 10 or 11. To run it from the source instead, build the editor into the package first:

```bash
npm ci
npm run build:desktop
pip install -e "./python[desktop]"
masklight-desktop                       # or: masklight-desktop portrait.masklight
```

While working on the editor, `npm run dev:desktop` serves it with hot reload, and `masklight-desktop --ui http://localhost:5174/ --debug` shows it in the app's window with the real Python behind it and the web inspector open.

### The command line

```bash
pip install "./python[full]"
masklight effects
masklight faces samples/person.jpg
masklight export portrait.masklight -o portrait.webp
masklight batch portrait.masklight ~/Pictures/trip -o ~/Pictures/trip-edited
```

### The website and the web app

Requires Node.js 24 (see `.nvmrc`) or 22.13+:

```bash
npm ci
npm run dev
```

The first run downloads Pyodide's NumPy, Pillow, and OpenCV wheels from jsDelivr into `public/python/` and checks each against its SHA-256. Then open the address Vite prints (usually `http://localhost:5173`), and `/app/` for the editor.

| Command                             | Purpose                                                         |
| ----------------------------------- | --------------------------------------------------------------- |
| `npm run dev`                       | Development server for the product page and the web app         |
| `npm run dev:desktop`               | Development server for the desktop app's editor (port 5174)     |
| `npm test`                          | Run the TypeScript tests, and the package inside Pyodide        |
| `npm run check`                     | Type check, ESLint, Prettier check, and tests                   |
| `npm run build`                     | Type check, production build to `dist/`, and build verification |
| `npm run build:desktop`             | Build the editor into `python/src/masklight/desktop/ui/`        |
| `npm run preview`                   | Serve the production build                                      |
| `python scripts/prepare_samples.py` | Remake the sample photos' web copies and the before and after   |

### CI, deployment & releases

Every push and pull request runs [`ci.yml`](.github/workflows/ci.yml) with two jobs. The Python job runs Ruff, mypy, and pytest on Python 3.12 and 3.14, and checks the editor's list of sample photos. The site job runs `npm run check`, the production build with `DEPLOY_BASE=/masklight/`, the desktop build, `html-validate` on both pages, and Lighthouse CI, which fails the run if Accessibility, Best Practices, or SEO drop below 95, if Performance drops below 80 on the median of three runs, or if a page's JavaScript outgrows its budget. Pushes to `main` that pass both publish that same `dist/` folder to GitHub Pages.

A version tag runs [`release.yml`](.github/workflows/release.yml), which builds, self-tests, and packs the app on three runners and publishes a GitHub release. To release, raise the version in `python/pyproject.toml`, `python/src/masklight/__init__.py`, and `package.json` (a test checks they match), then:

```bash
git tag -s v1.3.0 -m "MaskLight 1.3.0" && git push origin v1.3.0
```

Dependabot opens grouped quarterly updates for npm, pip, and the workflows' actions.

---

## 📸 Screenshots

<table>
  <tr>
    <td width="64%" valign="top"><img src="./docs/screenshots/compare.jpg" alt="The editor comparing the astronaut: the original on the left of a seam of light, and on the right the background blurred and black and white with the face kept, with a black and white layer and a blur layer in the panel" width="100%" /></td>
    <td width="18%" valign="top"><img src="./docs/screenshots/mobile.jpg" alt="The web app on a phone: the portrait with its face region and the background pixelated, and the layers sheet below it" width="100%" /></td>
    <td width="18%" valign="top"><img src="./docs/screenshots/mobile-effects.jpg" alt="The web app on a phone: the cat with a sepia background, and the eight effects to add, each shown on the cat" width="100%" /></td>
  </tr>
</table>

<details>
  <summary>More views (editing, the welcome card, the product page)</summary>
  <br />
  <img src="./docs/screenshots/editor.jpg" alt="The editor with the portrait: the face in its soft oval, the background pixelated, and the pixelate layer open in the panel" width="49%" />
  <img src="./docs/screenshots/welcome.jpg" alt="The editor before a photo is open: the welcome card with the open button and four sample photos" width="49%" />
  <img src="./docs/screenshots/product-page.jpg" alt="The product page: the astronaut's before and after set up like the editor, with the face's region and the layers panel, beside the headline and the download buttons" width="49%" />
</details>

---

## 🔭 Possible Improvements

- Signing and notarizing the installers with an Apple Developer ID and a Windows code signing certificate, so the first launch needs no extra click.
- Updates from inside the app, checking the GitHub releases.
- A brush for drawing a region by hand, and segmentation that follows the outline of a face or a person instead of an ellipse.
- Browser end-to-end tests (for example Playwright) that run the real worker and OpenCV in CI.

---

## 🙏 Credits & License

- **Artwork:** The logo, icons, and app icon are my own design.
- **Sample photos:** The portrait, the astronaut, the dog, and the cat are AI-generated images of my own, made for this project. No real person is shown.
- **Libraries:** NumPy (BSD), OpenCV and its Haar cascades (Apache 2.0 and BSD, loaded from the OpenCV package, not copied here), Pillow (MIT-CMU), pywebview (BSD), PyInstaller (GPL 2.0 with an exception that allows any license for the apps it builds), Pyodide and its NumPy, Pillow, and OpenCV builds (MPL 2.0, with each package's own license). One line of Pyodide is changed at build time by `scripts/lazy-memory.mjs`.
- **Fonts:** Geist and Heebo (OFL 1.1, self-hosted with [Fontsource](https://fontsource.org/)).
- **License:** My own code is released under the [MIT License](LICENSE). Third-party assets above keep their own terms.

---

## 👤 About Me

<div align="center">

  <h3>NM Dev · Nitzan Mizrachi</h3>

  <p>
    <a href="https://nm-dev.com">
      <img src="https://img.shields.io/badge/Portfolio-Visit-FF5722?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Visit my portfolio" />
    </a>
    <a href="https://www.linkedin.com/in/nitzan-mizrachi/">
      <img src="https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="Connect on LinkedIn" />
    </a>
    <a href="mailto:nitzanm23@gmail.com">
      <img src="https://img.shields.io/badge/Email-Contact-D14836?style=for-the-badge&logo=gmail&logoColor=white" alt="Contact by email" />
    </a>
    <a href="https://github.com/nitzanm23">
      <img src="https://img.shields.io/badge/GitHub-Profile-181717?style=for-the-badge&logo=github&logoColor=white" alt="View my GitHub profile" />
    </a>
  </p>

  <table align="center">
    <tr>
      <td align="center">
        <img src="./docs/branding/ascii-signature.png" alt="NM Dev ASCII signature" width="250" />
      </td>
      <td align="center">
        <img src="./docs/branding/handwritten-signature.png" alt="Nitzan Mizrachi handwritten signature" width="250" />
      </td>
    </tr>
  </table>

  <p><a href="#top">⬆ Back to top</a></p>

</div>
