/**
 * MaskLight: the welcome card, shown until a photo is open.
 *
 * An open button, a note about dropping files, the four samples, and a line saying where the
 * photo stays. The web app adds a way back to the product page and the credit lines.
 */

import { h, icon } from "../dom";
import { credit } from "./credit";

export interface Sample {
  id: string;
  label: string;
  width: number;
  height: number;
}

export interface WelcomeOptions {
  kind: "desktop" | "browser";
  base: string;
  site: string;
  samples: Sample[];
  open(): void;
  openSample(sample: Sample): void;
}

export class Welcome {
  readonly element: HTMLElement;
  private note: HTMLElement;

  constructor(options: WelcomeOptions) {
    const browser = options.kind === "browser";
    this.note = h("p", { class: "status" });
    const samples = options.samples.map((sample) =>
      h(
        "button",
        {
          type: "button",
          class: "sample",
          onclick: () => options.openSample(sample),
          "aria-label": `Open the sample photo: ${sample.label}`,
        },
        h("img", {
          src: `${options.base}samples/${sample.id}-thumb.webp`,
          alt: "",
          width: 107,
          height: 160,
          loading: "lazy",
        }),
        h("span", {}, sample.label),
      ),
    );
    this.element = h(
      "section",
      { class: "welcome glass", "aria-labelledby": "welcome-title" },
      h("h2", { id: "welcome-title" }, "Open a photo to start"),
      h(
        "p",
        {},
        "MaskLight finds the faces for you. Then each layer blurs, pixelates or tones the photo inside the regions or outside them.",
      ),
      h(
        "div",
        { class: "welcome-actions" },
        h(
          "button",
          { type: "button", class: "primary", onclick: () => options.open() },
          icon("open"),
          "Open a photo",
        ),
        h(
          "span",
          { class: "drop-note" },
          "or drop a photo or a .masklight project here",
        ),
      ),
      h("p", { class: "label" }, "Or try a sample photo"),
      h("div", { class: "samples" }, ...samples),
      this.note,
      h(
        "p",
        { class: "where" },
        browser
          ? "Everything runs in this tab with Python and Pyodide. Your photo never leaves your computer. "
          : "Photos and projects stay on this computer.",
        browser
          ? h("a", { href: `${options.site}#download` }, "Get the desktop app")
          : null,
      ),
      browser ? credit("welcome-footer") : null,
    );
  }

  /** A line under the samples, such as "Loading OpenCV for the face search." */
  setNote(text: string | null): void {
    this.note.textContent = text ?? "";
  }
}
