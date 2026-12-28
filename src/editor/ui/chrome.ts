/**
 * MaskLight: the editor's controls around the photo: the top bar, the tool rail and the view
 * bar.
 *
 * Every button sends a command name to the editor, the same names the keyboard shortcuts send
 * (keys.ts), so a button and its key always do the same thing. The chrome only shows state:
 * which buttons work right now, which tool is on, the zoom, and the photo's name.
 */

import { t } from "../../i18n";
import { h, icon, type IconName } from "../dom";
import type { Command } from "../keys";
import type { Tool } from "../stage";

export type ChromeCommand = Command | "more";

export interface ChromeOptions {
  kind: "desktop" | "browser";
  /** The site's base path, for the logo files. */
  base: string;
  /** The product page, which the web app links back to. */
  site: string;
  mac: boolean;
  run(command: ChromeCommand): void;
}

/** The tools, each named by its tool in t().chrome. */
const TOOLS: { tool: Tool; iconName: IconName; key: string }[] = [
  { tool: "select", iconName: "select", key: "V" },
  { tool: "rectangle", iconName: "rectangle", key: "R" },
  { tool: "ellipse", iconName: "ellipse", key: "E" },
];

/** The top bar, the tool rail and the view bar, which send commands to the editor. */
export class Chrome {
  readonly topBar: HTMLElement;
  readonly tools: HTMLElement;
  readonly viewBar: HTMLElement;
  private title: HTMLElement;
  private zoomLabel: HTMLElement;
  private buttons = new Map<string, HTMLButtonElement>();
  private toolButtons = new Map<Tool, HTMLButtonElement>();
  private fitted = true;

  constructor(private options: ChromeOptions) {
    this.title = h("p", { class: "doc-title" }, t().chrome.noPhoto);
    this.zoomLabel = h("span", { class: "zoom-value" }, t().chrome.fit);
    this.topBar = this.buildTopBar();
    this.tools = this.buildTools();
    this.viewBar = this.buildViewBar();
  }

  /** Moves the focus to a button by its command name. */
  focus(name: string): void {
    this.buttons.get(name)?.focus();
  }

  /** Turns a button on or off by its command name. */
  enable(name: string, on: boolean): void {
    const button = this.buttons.get(name);
    if (button) button.disabled = !on;
  }

  enableTools(on: boolean): void {
    for (const button of this.toolButtons.values()) button.disabled = !on;
  }

  setTool(tool: Tool): void {
    for (const [name, button] of this.toolButtons)
      button.setAttribute("aria-pressed", String(name === tool));
  }

  setComparing(on: boolean): void {
    this.buttons.get("compare")?.setAttribute("aria-pressed", String(on));
  }

  setTitle(name: string, width: number, height: number): void {
    this.title.replaceChildren(
      h("span", { class: "name" }, name),
      h("span", { class: "meta" }, `${width} × ${height}`),
    );
  }

  /**
   * Shows the zoom. While the photo fits the window the fit button offers the actual size
   * (100%), and once zoomed it offers to fit the photo again, so it always does something.
   */
  setZoom(scale: number, fitted: boolean): void {
    const percent = Math.round(scale * 100);
    this.zoomLabel.textContent = fitted
      ? t().chrome.fitZoom(percent)
      : `${percent}%`;
    this.fitted = fitted;
    const button = this.buttons.get("fit");
    if (!button) return;
    const label = fitted ? t().chrome.actualSize : t().chrome.fitWindow;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.setAttribute("aria-keyshortcuts", fitted ? "1" : "0");
    button.replaceChildren(icon(fitted ? "actual" : "fit"));
  }

  // --- Building ---
  private keys(mac: string, other: string): string {
    return this.options.mac ? mac : other;
  }

  private iconButton(
    name: ChromeCommand,
    label: string,
    iconName: IconName,
    extra: Record<string, unknown> = {},
  ): HTMLButtonElement {
    const button = h(
      "button",
      {
        type: "button",
        class: `bar-button ${name}`,
        "aria-label": label,
        title: label,
        onclick: () => this.options.run(name),
        ...extra,
      },
      icon(iconName),
    );
    this.buttons.set(name, button);
    return button;
  }

  /** A button with its word beside the icon. Narrow screens hide the word, not the name. */
  private labelled(
    name: ChromeCommand,
    label: string,
    iconName: IconName,
    extra: Record<string, unknown> = {},
  ): HTMLButtonElement {
    const button = h(
      "button",
      {
        type: "button",
        class: `bar-button labelled ${name}`,
        "aria-label": label,
        onclick: () => this.options.run(name),
        ...extra,
      },
      icon(iconName),
      h("span", {}, label),
    );
    this.buttons.set(name, button);
    return button;
  }

  private buildTopBar(): HTMLElement {
    const { base, kind, site } = this.options;
    const logo = h(
      "picture",
      {},
      h("source", {
        media: "(max-width: 520px)",
        srcset: `${base}brand/mark.svg`,
      }),
      h("img", {
        src: `${base}brand/logo-dark.svg`,
        alt: "",
        width: 158,
        height: 40,
      }),
    );
    // The desktop app has no website behind it, so its logo is not a link.
    const brand =
      kind === "browser"
        ? h(
            "a",
            { class: "brand", href: site, "aria-label": t().chrome.homeLabel },
            logo,
          )
        : h(
            "span",
            { class: "brand", role: "img", "aria-label": "MaskLight" },
            logo,
          );
    const home =
      kind === "browser"
        ? h(
            "a",
            {
              class: "bar-button labelled home",
              href: site,
              "aria-label": t().chrome.home,
            },
            icon("home"),
            h("span", {}, t().chrome.home),
          )
        : null;
    return h(
      "header",
      { class: "topbar glass" },
      brand,
      h("h1", { class: "visually-hidden" }, t().chrome.editor),
      this.title,
      h(
        "div",
        { class: "bar-actions" },
        home,
        home ? h("span", { class: "divider", "aria-hidden": "true" }) : null,
        this.iconButton("undo", t().chrome.undo, "undo", {
          "aria-keyshortcuts": this.keys("Meta+Z", "Control+Z"),
        }),
        this.iconButton("redo", t().chrome.redo, "redo", {
          "aria-keyshortcuts": this.keys("Meta+Shift+Z", "Control+Y"),
        }),
        h("span", { class: "divider", "aria-hidden": "true" }),
        this.labelled("open", t().chrome.open, "open", {
          "aria-keyshortcuts": this.keys("Meta+O", "Control+O"),
        }),
        this.labelled("save", t().chrome.save, "save", {
          "aria-keyshortcuts": this.keys("Meta+S", "Control+S"),
        }),
        this.labelled("export", t().chrome.export, "export", {
          "aria-keyshortcuts": this.keys("Meta+E", "Control+E"),
        }),
        this.iconButton("more", t().chrome.more, "more", {
          "aria-haspopup": "dialog",
        }),
      ),
    );
  }

  private buildTools(): HTMLElement {
    return h(
      "nav",
      { class: "tools glass", "aria-label": t().chrome.tools },
      ...TOOLS.map(({ tool, iconName, key }) => {
        const label = t().chrome[tool];
        const button = h(
          "button",
          {
            type: "button",
            class: "tool",
            "aria-label": label,
            title: `${label} (${key})`,
            "aria-keyshortcuts": key,
            onclick: () => this.options.run(`tool:${tool}`),
          },
          icon(iconName),
        );
        this.toolButtons.set(tool, button);
        return button;
      }),
    );
  }

  private buildViewBar(): HTMLElement {
    // One button, two jobs: it reads the zoom when pressed (setZoom keeps it up to date).
    const fit = h(
      "button",
      {
        type: "button",
        class: "bar-button fit",
        "aria-label": t().chrome.actualSize,
        title: t().chrome.actualSize,
        "aria-keyshortcuts": "1",
        onclick: () => this.options.run(this.fitted ? "actual-size" : "fit"),
      },
      icon("actual"),
    );
    this.buttons.set("fit", fit);
    return h(
      "div",
      {
        class: "zoombar glass",
        role: "toolbar",
        "aria-label": t().chrome.view,
      },
      this.iconButton("zoom-out", t().chrome.zoomOut, "minus", {
        "aria-keyshortcuts": "-",
      }),
      this.zoomLabel,
      this.iconButton("zoom-in", t().chrome.zoomIn, "plus", {
        "aria-keyshortcuts": "+",
      }),
      fit,
      h("span", { class: "divider", "aria-hidden": "true" }),
      this.labelled("compare", t().chrome.compare, "compare", {
        "aria-pressed": "false",
        "aria-keyshortcuts": "C",
      }),
    );
  }
}
