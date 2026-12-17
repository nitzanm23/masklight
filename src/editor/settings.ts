/**
 * MaskLight: the settings the editor remembers between visits.
 *
 * Only the last export format, stored under masklight:settings:v1. Storage can be missing,
 * full or blocked (some private windows), so reading falls back to the defaults and writing
 * fails quietly.
 */

import type { ExportFormat } from "./engine/types";

export const STORAGE_KEY = "masklight:settings:v1";

export const FORMATS: { value: ExportFormat; label: string; note: string }[] = [
  { value: "png", label: "PNG", note: "Every pixel exactly, the largest file" },
  { value: "jpeg", label: "JPEG", note: "Smaller, for sharing and email" },
  { value: "webp", label: "WebP", note: "The smallest, for websites" },
];

export interface Settings {
  format: ExportFormat;
}

const DEFAULTS: Settings = { format: "png" };

/** The saved settings, with the default for anything missing or unknown */
export function loadSettings(storage: Storage | null): Settings {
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

/** Stores the settings, or keeps them for this visit only when storage fails */
export function saveSettings(
  storage: Storage | null,
  settings: Settings,
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Full or blocked: the setting then lasts until the page closes
  }
}
