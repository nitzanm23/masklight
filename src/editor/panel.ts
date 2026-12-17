/**
 * MaskLight: the panel with the regions, the layers, and the effects to add.
 *
 * The panel is rebuilt from the editor's state after each change, which keeps it simple: what
 * it shows is always the document. Sliders are the one exception. While one is dragged it only
 * updates its own number, so rebuilding does not take the slider out from under the pointer.
 */

import { h, icon } from "./dom";
import {
  AREAS,
  EFFECTS,
  MAX_LAYERS,
  SETTINGS,
  type Area,
  type Effect,
  type Layer,
  type MaskDocument,
  type Region,
  type Shape,
  amountText,
  describeLayer,
  featherPercent,
  layerUses,
  regionLabel,
} from "./model";

export interface PanelState {
  doc: MaskDocument | null;
  region: string | null;
  layer: string | null;
  /** Image URLs of each effect on a corner of the photo */
  thumbnails: Partial<Record<Effect, string>>;
  findingFaces: boolean;
}

export interface PanelEvents {
  selectRegion(id: string | null): void;
  selectLayer(id: string | null): void;
  findFaces(): void;
  regionShape(id: string, shape: Shape): void;
  /** live is true while the slider is dragged, and false when it is let go */
  regionFeather(id: string, percent: number, live: boolean): void;
  removeRegion(id: string): void;
  addLayer(effect: Effect): void;
  layerAmount(id: string, amount: number, live: boolean): void;
  layerArea(id: string, area: Area): void;
  layerRegion(layer: string, region: string): void;
  layerVisible(id: string, visible: boolean): void;
  moveLayer(id: string, step: -1 | 1): void;
  removeLayer(id: string): void;
}

export type PanelTab = "regions" | "layers" | "effects";

const size = (r: Region) => `${Math.round(r.width)} × ${Math.round(r.height)}`;
const shapeName = (shape: Shape) =>
  shape === "ellipse" ? "Ellipse" : "Rectangle";

export class Panel {
  readonly element: HTMLElement;
  private body: HTMLElement;
  private tabs: HTMLElement;
  private tab: PanelTab = "layers";

  constructor(private events: PanelEvents) {
    this.tabs = h("div", {
      class: "sheet-tabs",
      role: "tablist",
      "aria-label": "Panel",
    });
    this.body = h("div", { class: "panel-body" });
    this.element = h("aside", {
      class: "panel glass",
      "aria-label": "Regions and layers",
    });
    this.element.append(this.tabs, this.body);
  }

  /** On a phone the panel shows one block at a time, chosen with the tabs */
  showTab(tab: PanelTab): void {
    this.tab = tab;
    this.element.dataset.tab = tab;
    for (const button of this.tabs.querySelectorAll<HTMLElement>("[data-tab]"))
      button.setAttribute("aria-selected", String(button.dataset.tab === tab));
  }

  render(state: PanelState): void {
    // Rebuilding replaces the focused button, so focus moves to its replacement afterwards
    const focused = (document.activeElement as HTMLElement | null)?.dataset
      ?.key;
    this.renderTabs(state);
    this.body.replaceChildren(
      this.regions(state),
      this.layers(state),
      this.effects(state),
    );
    this.element.dataset.tab = this.tab;
    if (focused)
      this.element
        .querySelector<HTMLElement>(`[data-key="${CSS.escape(focused)}"]`)
        ?.focus();
  }

  private renderTabs(state: PanelState): void {
    const counts: Record<PanelTab, string> = {
      regions: `Regions${state.doc ? ` ${state.doc.regions.length}` : ""}`,
      layers: `Layers${state.doc ? ` ${state.doc.layers.length}` : ""}`,
      effects: "Effects",
    };
    this.tabs.replaceChildren(
      ...(Object.keys(counts) as PanelTab[]).map((tab) =>
        h(
          "button",
          {
            type: "button",
            role: "tab",
            "aria-selected": String(tab === this.tab),
            "data-key": `tab:${tab}`,
            "data-tab": tab,
            onclick: () => this.showTab(tab),
          },
          counts[tab],
        ),
      ),
    );
  }

  // --- Regions ---

  private regions(state: PanelState): HTMLElement {
    const doc = state.doc;
    const header = h(
      "div",
      { class: "block-head" },
      h("h2", { id: "regions-title" }, "Regions"),
      h(
        "button",
        {
          type: "button",
          class: "chip-button",
          "data-key": "find-faces",
          disabled: !doc || state.findingFaces,
          "aria-keyshortcuts": "F",
          onclick: () => this.events.findFaces(),
        },
        icon("face"),
        state.findingFaces ? "Finding faces" : "Find faces",
      ),
    );
    const block = h(
      "section",
      {
        class: "block",
        "data-block": "regions",
        "aria-labelledby": "regions-title",
      },
      header,
    );
    if (!doc) return block;
    if (doc.regions.length === 0) {
      block.append(
        h(
          "p",
          { class: "hint" },
          "No regions yet. Find the faces, or draw a rectangle or an ellipse on the photo.",
        ),
      );
      return block;
    }
    const list = h("ul", { class: "items" });
    for (const region of doc.regions)
      list.append(this.regionItem(doc, region, state.region === region.id));
    block.append(list);
    return block;
  }

  private regionItem(
    doc: MaskDocument,
    region: Region,
    open: boolean,
  ): HTMLElement {
    const label = regionLabel(doc, region.id);
    const item = h("li", { class: `item${open ? " open" : ""}` });
    item.append(
      h(
        "button",
        {
          type: "button",
          class: "row",
          "aria-expanded": String(open),
          "data-key": `region:${region.id}`,
          onclick: () => this.events.selectRegion(open ? null : region.id),
        },
        icon(region.shape),
        h("span", { class: "name" }, label),
        h("span", { class: "meta" }, size(region)),
      ),
    );
    if (!open) return item;
    const percent = featherPercent(region);
    const output = h("output", { class: "value" }, `${percent}%`);
    item.append(
      h(
        "div",
        { class: "controls" },
        this.segmented(
          `Shape of ${label}`,
          (["ellipse", "rectangle"] as Shape[]).map((shape) => ({
            label: shapeName(shape),
            key: `shape:${region.id}:${shape}`,
            pressed: region.shape === shape,
            pick: () => this.events.regionShape(region.id, shape),
          })),
        ),
        this.slider({
          label: "Soft edge",
          key: `feather:${region.id}`,
          low: 0,
          high: 100,
          value: percent,
          output,
          text: (value) => `${value}%`,
          change: (value, live) =>
            this.events.regionFeather(region.id, value, live),
        }),
        h(
          "div",
          { class: "actions" },
          h(
            "button",
            {
              type: "button",
              class: "quiet danger",
              "data-key": `remove-region:${region.id}`,
              onclick: () => this.events.removeRegion(region.id),
            },
            icon("remove"),
            "Remove region",
          ),
        ),
      ),
    );
    return item;
  }

  // --- Layers ---

  private layers(state: PanelState): HTMLElement {
    const doc = state.doc;
    const block = h(
      "section",
      {
        class: "block",
        "data-block": "layers",
        "aria-labelledby": "layers-title",
      },
      h(
        "div",
        { class: "block-head" },
        h("h2", { id: "layers-title" }, "Layers"),
      ),
    );
    if (!doc) return block;
    if (doc.layers.length === 0) {
      block.append(
        h(
          "p",
          { class: "hint" },
          doc.regions.length > 0
            ? "Add an effect to start. It works outside the regions, and you can switch it to inside."
            : "Add an effect to start. Without regions it works on the whole photo.",
        ),
      );
      return block;
    }
    block.append(
      h(
        "p",
        { class: "hint small" },
        "The top layer is drawn last, over the ones below it.",
      ),
    );
    const list = h("ol", { class: "items" });
    // The document draws layers from the first to the last, so the last is shown on top
    const order = [...doc.layers].reverse();
    order.forEach((layer, index) =>
      list.append(
        this.layerItem(doc, layer, state, {
          top: index === 0,
          bottom: index === order.length - 1,
        }),
      ),
    );
    block.append(list);
    return block;
  }

  private layerItem(
    doc: MaskDocument,
    layer: Layer,
    state: PanelState,
    place: { top: boolean; bottom: boolean },
  ): HTMLElement {
    const open = state.layer === layer.id;
    const setting = SETTINGS[layer.effect];
    const thumb = state.thumbnails[layer.effect];
    const item = h("li", {
      class: `item layer${open ? " open" : ""}${layer.visible ? "" : " off"}`,
    });
    item.append(
      h(
        "div",
        { class: "row-wrap" },
        h(
          "button",
          {
            type: "button",
            class: "row",
            "aria-expanded": String(open),
            "data-key": `layer:${layer.id}`,
            onclick: () => this.events.selectLayer(open ? null : layer.id),
          },
          thumb
            ? h("img", { class: "thumb", src: thumb, alt: "" })
            : h("span", { class: "thumb" }),
          h(
            "span",
            { class: "name" },
            setting.label,
            h(
              "span",
              { class: "meta" },
              describeLayer(doc, layer).slice(setting.label.length + 1),
            ),
          ),
        ),
        h(
          "button",
          {
            type: "button",
            class: "icon-button",
            "aria-pressed": String(!layer.visible),
            "aria-label": `${layer.visible ? "Hide" : "Show"} ${setting.label}`,
            title: layer.visible ? "Hide" : "Show",
            "data-key": `visible:${layer.id}`,
            onclick: () => this.events.layerVisible(layer.id, !layer.visible),
          },
          icon(layer.visible ? "eye" : "hidden"),
        ),
      ),
    );
    if (!open) return item;

    const output = h(
      "output",
      { class: "value" },
      amountText(layer.effect, layer.amount),
    );
    const controls = h(
      "div",
      { class: "controls" },
      this.slider({
        label: "Amount",
        key: `amount:${layer.id}`,
        low: setting.low,
        high: setting.high,
        value: layer.amount,
        output,
        text: (value) => amountText(layer.effect, value),
        change: (value, live) => this.events.layerAmount(layer.id, value, live),
      }),
      this.segmented(
        `Where ${setting.label} works`,
        AREAS.map(({ value, label }) => ({
          label,
          key: `area:${layer.id}:${value}`,
          pressed: layer.area === value,
          disabled: value !== "everywhere" && doc.regions.length === 0,
          pick: () => this.events.layerArea(layer.id, value),
        })),
      ),
    );
    if (layer.area !== "everywhere" && doc.regions.length > 1) {
      controls.append(
        h(
          "div",
          { class: "field" },
          h(
            "span",
            { class: "label", id: `uses-${layer.id}` },
            "Regions it uses",
          ),
          h(
            "div",
            {
              class: "chips",
              role: "group",
              "aria-labelledby": `uses-${layer.id}`,
            },
            ...doc.regions.map((region) =>
              h(
                "button",
                {
                  type: "button",
                  class: "chip",
                  "aria-pressed": String(layerUses(layer, region.id)),
                  "data-key": `uses:${layer.id}:${region.id}`,
                  onclick: () => this.events.layerRegion(layer.id, region.id),
                },
                regionLabel(doc, region.id),
              ),
            ),
          ),
        ),
      );
    }
    controls.append(
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          {
            type: "button",
            class: "quiet",
            disabled: place.top,
            "data-key": `up:${layer.id}`,
            onclick: () => this.events.moveLayer(layer.id, 1),
          },
          icon("up"),
          "Move up",
        ),
        h(
          "button",
          {
            type: "button",
            class: "quiet",
            disabled: place.bottom,
            "data-key": `down:${layer.id}`,
            onclick: () => this.events.moveLayer(layer.id, -1),
          },
          icon("down"),
          "Move down",
        ),
        h(
          "button",
          {
            type: "button",
            class: "quiet danger",
            "data-key": `remove-layer:${layer.id}`,
            onclick: () => this.events.removeLayer(layer.id),
          },
          icon("remove"),
          "Remove",
        ),
      ),
    );
    item.append(controls);
    return item;
  }

  // --- Effects ---

  private effects(state: PanelState): HTMLElement {
    const full = (state.doc?.layers.length ?? 0) >= MAX_LAYERS;
    return h(
      "section",
      {
        class: "block",
        "data-block": "effects",
        "aria-labelledby": "effects-title",
      },
      h(
        "div",
        { class: "block-head" },
        h("h2", { id: "effects-title" }, "Add an effect"),
      ),
      h(
        "div",
        { class: "effects" },
        ...EFFECTS.map((effect) => {
          const thumb = state.thumbnails[effect];
          return h(
            "button",
            {
              type: "button",
              class: "effect",
              disabled: !state.doc || full,
              "data-key": `add:${effect}`,
              onclick: () => this.events.addLayer(effect),
            },
            thumb
              ? h("img", { src: thumb, alt: "" })
              : h("span", { class: "swatch" }),
            h("span", {}, SETTINGS[effect].label),
          );
        }),
      ),
    );
  }

  // --- Controls ---

  private segmented(
    label: string,
    options: {
      label: string;
      key: string;
      pressed: boolean;
      disabled?: boolean;
      pick(): void;
    }[],
  ): HTMLElement {
    return h(
      "div",
      { class: "segmented", role: "group", "aria-label": label },
      ...options.map((option) =>
        h(
          "button",
          {
            type: "button",
            "aria-pressed": String(option.pressed),
            disabled: option.disabled,
            "data-key": option.key,
            onclick: () => {
              if (!option.pressed) option.pick();
            },
          },
          option.label,
        ),
      ),
    );
  }

  private slider(options: {
    label: string;
    key: string;
    low: number;
    high: number;
    value: number;
    output: HTMLOutputElement;
    text(value: number): string;
    change(value: number, live: boolean): void;
  }): HTMLElement {
    const id = `slider-${options.key.replace(/[^\w-]/g, "-")}`;
    const input = h("input", {
      type: "range",
      id,
      min: options.low,
      max: options.high,
      step: 1,
      value: options.value,
      "data-key": options.key,
      "aria-valuetext": options.text(options.value),
    });
    const fill = () => {
      const share =
        (Number(input.value) - options.low) / (options.high - options.low);
      input.style.setProperty("--fill", `${share * 100}%`);
    };
    fill();
    input.addEventListener("input", () => {
      const value = Number(input.value);
      options.output.textContent = options.text(value);
      input.setAttribute("aria-valuetext", options.text(value));
      fill();
      options.change(value, true);
    });
    input.addEventListener("change", () =>
      options.change(Number(input.value), false),
    );
    options.output.setAttribute("for", id);
    return h(
      "div",
      { class: "field slider" },
      h("label", { for: id, class: "label" }, options.label),
      options.output,
      input,
    );
  }
}
