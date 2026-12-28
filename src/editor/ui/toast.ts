/**
 * MaskLight: short messages at the bottom of the window.
 *
 * One message at a time, read out by screen readers through its live region. An error stays
 * longer and is tinted red.
 */

import { h } from "../dom";

export type Tone = "info" | "error";

/** Shows one short message at a time, read out by screen readers. */
export class Toast {
  readonly element: HTMLElement;
  private timer = 0;

  constructor() {
    this.element = h("div", {
      class: "toast",
      role: "status",
      "aria-live": "polite",
    });
  }

  /** Shows a message. A time of 0 keeps it until the next one. */
  show(text: string, tone: Tone = "info", time = 4000): void {
    window.clearTimeout(this.timer);
    this.element.textContent = text;
    this.element.dataset.tone = tone;
    this.element.classList.add("shown");
    if (time > 0) this.timer = window.setTimeout(() => this.hide(), time);
  }

  hide(): void {
    this.element.classList.remove("shown");
  }
}
