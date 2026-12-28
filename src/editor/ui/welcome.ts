/**
 * MaskLight: the welcome card, shown until a photo is open.
 *
 * An open button, a note about dropping files, the four samples, and a line saying where the
 * photo stays. The web app adds a way back to the product page and the credit lines.
 */

import { t } from "../../i18n";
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

/** The welcome card, shown until a photo is open. */
export class Welcome {
  readonly element: HTMLElement;
  private note: HTMLElement;

  constructor(options: WelcomeOptions) {
    const browser = options.kind === "browser";
    this.note = h("p", { class: "status" });
    const words = t().welcome;
    const samples = options.samples.map((sample) => {
      const name = t().samples[sample.id] ?? sample.label;
      return h(
        "button",
        {
          type: "button",
          class: "sample",
          onclick: () => options.openSample(sample),
          "aria-label": words.sample(name),
        },
        h("img", {
          src: `${options.base}samples/${sample.id}-thumb.webp`,
          alt: "",
          width: 107,
          height: 160,
          loading: "lazy",
        }),
        h("span", {}, name),
      );
    });
    this.element = h(
      "section",
      { class: "welcome glass", "aria-labelledby": "welcome-title" },
      h("h2", { id: "welcome-title" }, words.title),
      h("p", {}, words.text),
      h(
        "div",
        { class: "welcome-actions" },
        h(
          "button",
          { type: "button", class: "primary", onclick: () => options.open() },
          icon("open"),
          words.open,
        ),
        h("span", { class: "drop-note" }, words.drop),
      ),
      h("p", { class: "label" }, words.samples),
      h("div", { class: "samples" }, ...samples),
      this.note,
      h(
        "p",
        { class: "where" },
        browser ? words.whereBrowser : words.whereDesktop,
        browser
          ? h("a", { href: `${options.site}#download` }, words.getDesktop)
          : null,
      ),
      browser ? credit("welcome-footer") : null,
    );
  }

  /** A line under the samples, such as "Loading OpenCV for the face search.". */
  setNote(text: string | null): void {
    this.note.textContent = text ?? "";
  }
}
