/**
 * MaskLight: the stage, where the photo and its regions are shown and drawn.
 *
 * The photo is an <img> of the latest preview. On top of it an SVG with the photo's own size
 * as its viewBox draws the regions, so the overlay uses the same pixels as the document and
 * scales with the photo for free. A pointer position becomes photo pixels with one division.
 *
 * The stage does not change the document itself. It reports what the person did (select,
 * reshape, draw) and the editor makes the change, so undo and redo see every edit.
 */

import { t } from "../i18n";
import { s } from "./dom";
import {
  type Box,
  type Grip,
  type Point,
  boxFromDrag,
  dragBox,
  fitScale,
  handleAt,
  handlePoint,
  HANDLES,
  keepOnPhoto,
  regionAt,
  roundBox,
  stepZoom,
} from "./geometry";
import {
  MIN_SIDE,
  type MaskDocument,
  type Region,
  type Shape,
  regionLabel,
} from "./model";

export type Tool = "select" | Shape;

export interface StageEvents {
  select(id: string | null): void;
  /** A region moved or resized. Called on every pointer move of the drag. */
  reshape(id: string, box: Box): void;
  /** A move or resize ended. */
  settle(): void;
  /** A new region was drawn with the rectangle or ellipse tool. */
  draw(shape: Shape, box: Box): void;
  /** The zoom changed, as a share of the photo's size. */
  zoomed(scale: number, fitted: boolean): void;
}

// Room around the photo when it fits the stage, in screen pixels.
const MARGIN = 28;
// How far from a handle a pointer still grabs it, in screen pixels.
const REACH = 9;

interface Drag {
  kind: "grip" | "draw" | "pan" | "seam";
  start: Point;
  /** The pointer's start position on screen, for panning. */
  screen: Point;
  grip?: Grip;
  id?: string;
  box?: Box;
  scroll?: Point;
  moved: boolean;
}

/** The photo, its regions, the drawing tools, and the before and after seam. */
export class Stage {
  readonly element: HTMLElement;
  private scroller: HTMLElement;
  private frame: HTMLElement;
  private photo: HTMLImageElement;
  private before: HTMLImageElement;
  private glow: HTMLImageElement;
  private overlay: SVGSVGElement;
  private seam: HTMLElement;

  private doc: MaskDocument | null = null;
  private selected: string | null = null;
  private currentTool: Tool = "select";
  /** Null while the photo fits the stage. */
  private zoom: number | null = null;
  private comparing = false;
  /** Where the compare seam is, from 0 (left) to 1 (right). */
  private split = 0.5;
  private drag: Drag | null = null;
  private sketch: SVGElement | null = null;
  private reveal = new Set<string>();

  constructor(private events: StageEvents) {
    this.glow = Object.assign(document.createElement("img"), {
      alt: "",
      className: "glow",
    });
    this.photo = Object.assign(document.createElement("img"), {
      className: "photo",
    });
    this.before = Object.assign(document.createElement("img"), {
      alt: "",
      className: "before",
    });
    this.overlay = s("svg", { class: "overlay", "aria-hidden": "true" });
    this.seam = document.createElement("div");
    this.seam.className = "seam";
    this.seam.tabIndex = 0;
    this.seam.setAttribute("role", "slider");
    this.seam.setAttribute("aria-label", t().stage.compare);
    this.seam.setAttribute("aria-valuemin", "0");
    this.seam.setAttribute("aria-valuemax", "100");
    this.seam.addEventListener("keydown", (event) => this.seamKey(event));
    this.seam.addEventListener("pointerdown", (event) => this.startSeam(event));

    this.frame = document.createElement("div");
    this.frame.className = "frame";
    this.frame.append(this.photo, this.before, this.overlay, this.seam);
    this.scroller = document.createElement("div");
    this.scroller.className = "scroller";
    this.scroller.append(this.frame);
    this.element = document.createElement("div");
    this.element.className = "stage-view";
    this.element.append(this.glow, this.scroller);

    this.overlay.addEventListener("pointerdown", (event) => this.down(event));
    this.overlay.addEventListener("pointermove", (event) => this.move(event));
    this.overlay.addEventListener("pointerup", (event) => this.up(event));
    this.overlay.addEventListener("pointercancel", () => this.cancel());
    this.scroller.addEventListener("wheel", (event) => this.wheel(event), {
      passive: false,
    });
    new ResizeObserver(() => this.layout()).observe(this.scroller);
  }

  // --- What the editor tells the stage ---
  /** A new photo and its document: sets the overlay's pixel grid and fits the photo. */
  setPhoto(name: string, doc: MaskDocument): void {
    this.doc = doc;
    this.selected = null;
    this.overlay.setAttribute("viewBox", `0 0 ${doc.width} ${doc.height}`);
    this.photo.alt = t().stage.photo(name);
    this.zoom = null;
    this.comparing = false;
    this.element.classList.remove("comparing");
    this.layout();
  }

  /** Shows a new preview. The glow behind the stage uses it too, so it follows the colors. */
  showPreview(url: string): void {
    this.photo.src = url;
    this.glow.src = url;
  }

  showOriginal(url: string): void {
    this.before.src = url;
  }

  setDocument(doc: MaskDocument, selected: string | null): void {
    this.doc = doc;
    this.selected = selected;
    this.drawRegions();
  }

  /** Plays the outline sweep on these regions the next time they are drawn. */
  revealRegions(ids: string[]): void {
    for (const id of ids) this.reveal.add(id);
    this.drawRegions();
  }

  setTool(tool: Tool): void {
    this.currentTool = tool;
    this.element.dataset.tool = tool;
  }

  setCompare(on: boolean): void {
    this.comparing = on;
    this.element.classList.toggle("comparing", on);
    this.updateSeam();
  }

  get isComparing(): boolean {
    return this.comparing;
  }

  get tool(): Tool {
    return this.currentTool;
  }

  /** Whether the photo fits the window, rather than a zoom of its own. */
  get fitted(): boolean {
    return this.zoom === null;
  }

  /** Writes the stage's own words again, after the language changed. */
  relabel(name: string): void {
    this.seam.setAttribute("aria-label", t().stage.compare);
    if (this.doc) this.photo.alt = t().stage.photo(name);
    this.updateSeam();
  }

  zoomStep(direction: 1 | -1): void {
    this.setZoom(stepZoom(this.scale, direction));
  }

  /** Zooms to a share of the photo's size, keeping the point under the pointer in place. */
  setZoom(zoom: number, around?: { clientX: number; clientY: number }): void {
    if (!this.doc) return;
    const before = this.scale;
    const rect = this.scroller.getBoundingClientRect();
    const anchor = around ?? {
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    };
    const frame = this.frame.getBoundingClientRect();
    const spot = {
      x: (anchor.clientX - frame.left) / before,
      y: (anchor.clientY - frame.top) / before,
    };
    this.zoom = zoom;
    this.layout();
    const after = this.frame.getBoundingClientRect();
    this.scroller.scrollLeft += after.left + spot.x * zoom - anchor.clientX;
    this.scroller.scrollTop += after.top + spot.y * zoom - anchor.clientY;
  }

  fit(): void {
    this.zoom = null;
    this.layout();
  }

  /** Screen pixels per photo pixel. */
  get scale(): number {
    if (!this.doc) return 1;
    return (
      this.zoom ??
      fitScale(this.doc, this.scroller.getBoundingClientRect(), MARGIN)
    );
  }

  // --- Layout and drawing ---
  private layout(): void {
    if (!this.doc) return;
    const scale = this.scale;
    this.frame.style.width = `${Math.round(this.doc.width * scale)}px`;
    this.frame.style.height = `${Math.round(this.doc.height * scale)}px`;
    this.events.zoomed(scale, this.zoom === null);
    this.drawRegions();
  }

  private drawRegions(): void {
    const doc = this.doc;
    this.overlay.replaceChildren();
    if (!doc) return;
    // Handles and lines keep their screen size at any zoom.
    const unit = 1 / this.scale;
    this.overlay.style.setProperty("--unit", String(unit));
    for (const region of doc.regions) {
      const chosen = region.id === this.selected;
      const group = s("g", {
        class: `region${chosen ? " selected" : ""}${this.reveal.has(region.id) ? " reveal" : ""}`,
        "data-id": region.id,
      });
      group.append(this.shape(region, region, "edge"));
      // The inner line shows where the soft edge reaches full strength.
      const inset = Math.min(
        region.feather,
        region.width / 2 - unit,
        region.height / 2 - unit,
      );
      if (inset > unit * 3) {
        const inner = {
          x: region.x + inset,
          y: region.y + inset,
          width: region.width - inset * 2,
          height: region.height - inset * 2,
        };
        group.append(this.shape(region, inner, "feather"));
      }
      if (chosen) {
        group.append(
          s("rect", {
            class: "bounds",
            x: region.x,
            y: region.y,
            width: region.width,
            height: region.height,
          }),
        );
        for (const handle of HANDLES) {
          const spot = handlePoint(region, handle);
          group.append(
            s("rect", {
              class: `handle ${handle}`,
              x: spot.x - 4.5 * unit,
              y: spot.y - 4.5 * unit,
              width: 9 * unit,
              height: 9 * unit,
              rx: 2.5 * unit,
            }),
          );
        }
      }
      const label = s("title");
      label.textContent = regionLabel(doc, region.id);
      group.append(label);
      this.overlay.append(group);
    }
    this.reveal.clear();
    if (this.sketch) this.overlay.append(this.sketch);
  }

  private shape(region: Region, box: Box, className: string): SVGElement {
    // The outer edge measures its length as 1, so the reveal can sweep it from 0 to 1.
    const pathLength = className === "edge" ? 1 : undefined;
    if (region.shape === "rectangle")
      return s("rect", { class: className, ...box, pathLength });
    return s("ellipse", {
      class: className,
      cx: box.x + box.width / 2,
      cy: box.y + box.height / 2,
      rx: box.width / 2,
      ry: box.height / 2,
      pathLength,
    });
  }

  // --- Pointer ---
  /** A pointer position in photo pixels. */
  private point(event: PointerEvent | MouseEvent): Point {
    const rect = this.overlay.getBoundingClientRect();
    const scale = rect.width / (this.doc?.width ?? 1);
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale,
    };
  }

  private down(event: PointerEvent): void {
    if (!this.doc || event.button !== 0 || this.comparing) return;
    const point = this.point(event);
    const screen = { x: event.clientX, y: event.clientY };
    const reach = REACH / this.scale;
    this.overlay.setPointerCapture(event.pointerId);

    if (this.currentTool !== "select") {
      this.drag = { kind: "draw", start: point, screen, moved: false };
      return;
    }
    const chosen = this.doc.regions.find((r) => r.id === this.selected);
    const handle = chosen ? handleAt(chosen, point, reach) : null;
    if (chosen && handle) {
      this.drag = {
        kind: "grip",
        grip: handle,
        id: chosen.id,
        box: { ...chosen },
        start: point,
        screen,
        moved: false,
      };
      return;
    }
    const hit = regionAt(this.doc.regions, point, reach / 2);
    if (hit) {
      if (hit.id !== this.selected) this.events.select(hit.id);
      this.drag = {
        kind: "grip",
        grip: "move",
        id: hit.id,
        box: { ...hit },
        start: point,
        screen,
        moved: false,
      };
      return;
    }
    // An empty spot: pans a zoomed photo, and clears the selection if the pointer does not move.
    this.drag = {
      kind: "pan",
      start: point,
      screen,
      scroll: { x: this.scroller.scrollLeft, y: this.scroller.scrollTop },
      moved: false,
    };
  }

  private move(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || !this.doc) {
      if (this.doc && this.currentTool === "select") this.hover(event);
      return;
    }
    const point = this.point(event);
    const dx = point.x - drag.start.x;
    const dy = point.y - drag.start.y;
    if (
      !drag.moved &&
      Math.hypot(event.clientX - drag.screen.x, event.clientY - drag.screen.y) <
        3
    )
      return;
    drag.moved = true;

    if (drag.kind === "pan" && drag.scroll) {
      this.scroller.scrollLeft =
        drag.scroll.x - (event.clientX - drag.screen.x);
      this.scroller.scrollTop = drag.scroll.y - (event.clientY - drag.screen.y);
    } else if (drag.kind === "grip" && drag.box && drag.grip && drag.id) {
      const box = keepOnPhoto(
        dragBox(drag.box, drag.grip, dx, dy),
        this.doc.width,
        this.doc.height,
      );
      this.events.reshape(drag.id, roundBox(box));
    } else if (drag.kind === "draw") {
      const box = boxFromDrag(drag.start, point, event.shiftKey);
      this.sketch = this.shape(
        { id: "", shape: this.currentTool as Shape, feather: 0, ...box },
        box,
        "sketch",
      );
      this.drawRegions();
    }
  }

  private up(event: PointerEvent): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag || !this.doc) return;
    if (drag.kind === "pan" && !drag.moved) this.events.select(null);
    else if (drag.kind === "grip" && drag.moved) this.events.settle();
    else if (drag.kind === "draw") {
      this.sketch = null;
      const box = boxFromDrag(drag.start, this.point(event), event.shiftKey);
      if (box.width >= MIN_SIDE && box.height >= MIN_SIDE)
        this.events.draw(this.currentTool as Shape, roundBox(box));
      else this.drawRegions();
    }
  }

  private cancel(): void {
    this.drag = null;
    this.sketch = null;
    this.drawRegions();
  }

  /** Shows the right cursor for what a press would do here. */
  private hover(event: PointerEvent): void {
    if (!this.doc) return;
    const point = this.point(event);
    const chosen = this.doc.regions.find((r) => r.id === this.selected);
    const handle = chosen ? handleAt(chosen, point, REACH / this.scale) : null;
    const cursor = handle
      ? `${handle}-resize`
      : regionAt(this.doc.regions, point, REACH / this.scale / 2)
        ? "move"
        : "";
    this.overlay.style.cursor = cursor;
  }

  /** Ctrl and the wheel zoom, which is also what a trackpad pinch sends. */
  private wheel(event: WheelEvent): void {
    if (!event.ctrlKey || !this.doc) return;
    event.preventDefault();
    const zoom = Math.min(
      Math.max(this.scale * Math.exp(-event.deltaY * 0.01), 0.05),
      4,
    );
    this.setZoom(zoom, event);
  }

  // --- Before and after ---
  private updateSeam(): void {
    const percent = Math.round(this.split * 100);
    this.before.style.clipPath = `inset(0 ${100 - percent}% 0 0)`;
    this.seam.style.left = `${percent}%`;
    this.seam.setAttribute("aria-valuenow", String(percent));
    this.seam.setAttribute("aria-valuetext", t().stage.split(percent));
  }

  private startSeam(event: PointerEvent): void {
    event.preventDefault();
    this.seam.setPointerCapture(event.pointerId);
    const follow = (move: PointerEvent) => {
      const rect = this.frame.getBoundingClientRect();
      this.split = Math.min(
        Math.max((move.clientX - rect.left) / rect.width, 0),
        1,
      );
      this.updateSeam();
    };
    const stop = () => {
      this.seam.removeEventListener("pointermove", follow);
      this.seam.removeEventListener("pointerup", stop);
    };
    this.seam.addEventListener("pointermove", follow);
    this.seam.addEventListener("pointerup", stop);
  }

  private seamKey(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.1 : 0.02;
    if (event.key === "ArrowLeft") this.split = Math.max(this.split - step, 0);
    else if (event.key === "ArrowRight")
      this.split = Math.min(this.split + step, 1);
    else if (event.key === "Home") this.split = 0;
    else if (event.key === "End") this.split = 1;
    else return;
    event.preventDefault();
    this.updateSeam();
  }
}
