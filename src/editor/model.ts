/**
 * MaskLight: the document the editor builds, and the changes it can make to it.
 *
 * The document is the same JSON the Python engine reads (masklight/document.py): regions in
 * pixels of the original photo, and layers drawn from the first to the last. Every change here
 * returns a new document and leaves the old one as it was, so the history can keep both.
 */

import { t } from "../i18n";

export type Shape = "rectangle" | "ellipse";
export type Area = "everywhere" | "inside" | "outside";
export type Effect =
  | "blur"
  | "pixelate"
  | "grayscale"
  | "sepia"
  | "brightness"
  | "contrast"
  | "saturation"
  | "negative";

export interface Region {
  id: string;
  shape: Shape;
  x: number;
  y: number;
  width: number;
  height: number;
  /** How far the soft edge reaches inward, in pixels. */
  feather: number;
}

export interface Layer {
  id: string;
  effect: Effect;
  amount: number;
  area: Area;
  /** The regions this layer uses, or null for all of them. */
  regions: string[] | null;
  visible: boolean;
}

export interface MaskDocument {
  format: "masklight";
  version: 1;
  width: number;
  height: number;
  regions: Region[];
  layers: Layer[];
}

export interface Setting {
  label: string;
  low: number;
  high: number;
  start: number;
  unit: "px" | "%" | "";
}

/**
 * The same ranges as SETTINGS in effects.py. A test compares the two through Pyodide. The labels
 * are the engine's English names, and the editor shows t().effects in its own language.
 */
export const SETTINGS: Record<Effect, Setting> = {
  blur: { label: "Blur", low: 1, high: 60, start: 16, unit: "px" },
  pixelate: { label: "Pixelate", low: 2, high: 120, start: 28, unit: "px" },
  grayscale: {
    label: "Black and white",
    low: 0,
    high: 100,
    start: 100,
    unit: "%",
  },
  sepia: { label: "Sepia", low: 0, high: 100, start: 80, unit: "%" },
  brightness: {
    label: "Brightness",
    low: -100,
    high: 100,
    start: 35,
    unit: "",
  },
  contrast: { label: "Contrast", low: -100, high: 100, start: 35, unit: "" },
  saturation: {
    label: "Saturation",
    low: -100,
    high: 100,
    start: 50,
    unit: "",
  },
  negative: { label: "Negative", low: 0, high: 100, start: 100, unit: "%" },
};

export const EFFECTS = Object.keys(SETTINGS) as Effect[];

/** Where a layer can work, in the order the panel offers them. */
export const AREAS: Area[] = ["outside", "inside", "everywhere"];

export const MAX_REGIONS = 64;
export const MAX_LAYERS = 32;
/** The smallest region a drag can draw, in photo pixels. */
export const MIN_SIDE = 8;

/** A document for a photo of this size, with nothing on it yet. */
export function emptyDocument(width: number, height: number): MaskDocument {
  return {
    format: "masklight",
    version: 1,
    width,
    height,
    regions: [],
    layers: [],
  };
}

/** The next free id with this prefix, such as r3 after r1 and r2. */
export function nextId(prefix: "r" | "l", taken: { id: string }[]): string {
  let highest = 0;
  for (const { id } of taken) {
    const match = new RegExp(`^${prefix}(\\d+)$`).exec(id);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `${prefix}${highest + 1}`;
}

/** The number Python will give the next face it finds, so its ids never clash with ours. */
export const nextRegionNumber = (doc: MaskDocument) =>
  Number(nextId("r", doc.regions).slice(1));

/**
 * "Region 3" for r3, and the place in the list for ids from elsewhere, in the editor's language.
 */
export function regionLabel(doc: MaskDocument, id: string): string {
  const match = /^r(\d+)$/.exec(id);
  const number = match
    ? Number(match[1])
    : doc.regions.findIndex((r) => r.id === id) + 1;
  return t().region(number);
}

// --- Regions ---
/** Adds regions after the others, up to the limit of MAX_REGIONS. */
export function addRegions(doc: MaskDocument, regions: Region[]): MaskDocument {
  const room = MAX_REGIONS - doc.regions.length;
  return {
    ...doc,
    regions: [...doc.regions, ...regions.slice(0, Math.max(room, 0))],
  };
}

/** Changes some measures of one region. */
export function updateRegion(
  doc: MaskDocument,
  id: string,
  change: Partial<Omit<Region, "id">>,
): MaskDocument {
  return {
    ...doc,
    regions: doc.regions.map((region) =>
      region.id === id ? { ...region, ...change } : region,
    ),
  };
}

/** Removes a region, and takes it out of every layer that named it. */
export function removeRegion(doc: MaskDocument, id: string): MaskDocument {
  return {
    ...doc,
    regions: doc.regions.filter((region) => region.id !== id),
    layers: doc.layers.map((layer) =>
      layer.regions?.includes(id)
        ? { ...layer, regions: layer.regions.filter((r) => r !== id) }
        : layer,
    ),
  };
}

/** The soft edge as a share of the region's half width, from 0 to 100. */
export function featherPercent(region: Region): number {
  const half = Math.min(region.width, region.height) / 2;
  return half > 0 ? Math.round(Math.min(region.feather / half, 1) * 100) : 0;
}

/** The soft edge in pixels for a share of the half width, the reverse of featherPercent. */
export function featherFromPercent(region: Region, percent: number): number {
  return (Math.min(region.width, region.height) / 2) * (percent / 100);
}

// --- Layers ---
/** A new layer with the effect's starting amount, outside the regions when there are any. */
export function addLayer(doc: MaskDocument, effect: Effect): MaskDocument {
  if (doc.layers.length >= MAX_LAYERS) return doc;
  const layer: Layer = {
    id: nextId("l", doc.layers),
    effect,
    amount: SETTINGS[effect].start,
    area: doc.regions.length > 0 ? "outside" : "everywhere",
    regions: null,
    visible: true,
  };
  return { ...doc, layers: [...doc.layers, layer] };
}

/** Changes some settings of one layer. */
export function updateLayer(
  doc: MaskDocument,
  id: string,
  change: Partial<Omit<Layer, "id">>,
): MaskDocument {
  return {
    ...doc,
    layers: doc.layers.map((layer) =>
      layer.id === id ? { ...layer, ...change } : layer,
    ),
  };
}

/** Removes a layer. */
export function removeLayer(doc: MaskDocument, id: string): MaskDocument {
  return { ...doc, layers: doc.layers.filter((layer) => layer.id !== id) };
}

/** Moves a layer one place up (drawn later) or down (drawn earlier). */
export function moveLayer(
  doc: MaskDocument,
  id: string,
  step: -1 | 1,
): MaskDocument {
  const from = doc.layers.findIndex((layer) => layer.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= doc.layers.length) return doc;
  const layers = [...doc.layers];
  [layers[from], layers[to]] = [layers[to] as Layer, layers[from] as Layer];
  return { ...doc, layers };
}

/** Turns one region on or off for a layer. All regions are on when the list is null. */
export function toggleLayerRegion(
  doc: MaskDocument,
  layerId: string,
  regionId: string,
) {
  const layer = doc.layers.find((l) => l.id === layerId);
  if (!layer) return doc;
  const all = doc.regions.map((r) => r.id);
  const current = layer.regions ?? all;
  const next = current.includes(regionId)
    ? current.filter((r) => r !== regionId)
    : all.filter((r) => r === regionId || current.includes(r));
  // A list that names every region is the same as "all", and stays "all" when regions are added.
  const regions = next.length === all.length ? null : next;
  return updateLayer(doc, layerId, { regions });
}

/** Whether a layer uses this region. */
export const layerUses = (layer: Layer, regionId: string) =>
  layer.regions === null || layer.regions.includes(regionId);

/** An amount with its unit: "16 px", "80%", or "35" for effects without a unit. */
export const amountText = (effect: Effect, amount: number): string =>
  t().amount(amount, SETTINGS[effect].unit);

/** A layer's amount and where it works, such as "16 px, outside 2 regions". */
export function layerMeta(doc: MaskDocument, layer: Layer): string {
  const count =
    layer.regions === null ? doc.regions.length : layer.regions.length;
  return t().layerMeta(
    amountText(layer.effect, layer.amount),
    layer.area,
    count,
  );
}

/** A short description of a layer, such as "Blur 16 px, outside 2 regions". */
export const describeLayer = (doc: MaskDocument, layer: Layer): string =>
  `${t().effects[layer.effect]} ${layerMeta(doc, layer)}`;
