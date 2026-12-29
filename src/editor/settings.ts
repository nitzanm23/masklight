/**
 * MaskLight: the settings the editor remembers between visits.
 *
 * Only the last export format, stored under masklight:settings:v1. The language has a key of
 * its own (i18n/index.ts). Storage can be missing, full, or blocked (some private windows), so
 * reading falls back to the defaults and writing fails quietly.
 */

import { t } from "../i18n";
import type { ExportFormat } from "./engine/types";

export const STORAGE_KEY = "masklight:settings:v1";

export const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "jpeg", label: "JPEG" },
  { value: "webp", label: "WebP" },
];

/** The formats as the export dialog offers them, each with a note in the editor's language. */
export const formatChoices = () =>
  FORMATS.map((format) => ({ ...format, note: t().formats[format.value] }));

/** What the editor needs of a store: localStorage on the website, a file in the desktop app. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

export interface Settings {
  format: ExportFormat;
}

const DEFAULTS: Settings = { format: "png" };

/** The saved settings, with the default for anything missing or unknown. */
export function loadSettings(storage: KeyValueStore | null): Settings {
  try {
    const saved = JSON.parse(
      storage?.getItem(STORAGE_KEY) ?? "{}",
    ) as Partial<Settings>;
    const known = FORMATS.some((f) => f.value === saved.format);
    return { format: known ? (saved.format as ExportFormat) : DEFAULTS.format };
  } catch {
    return { ...DEFAULTS };
  }
}

/** Stores the settings, or keeps them for this visit only when storage fails. */
export function saveSettings(
  storage: KeyValueStore | null,
  settings: Settings,
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Full or blocked: the setting then lasts until the page closes.
  }
}
