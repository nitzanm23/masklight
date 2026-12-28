/**
 * MaskLight: file names and downloads for the web app.
 *
 * The names match the desktop app's (masklight/desktop/api.py), so a photo exported in the
 * browser has the same name as one exported on the desktop.
 */

import type { ExportFormat } from "./engine/types";

export const EXTENSIONS: Record<ExportFormat, string> = {
  png: ".png",
  jpeg: ".jpg",
  webp: ".webp",
};

const TYPES: Record<ExportFormat, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/** The file name without its last extension: "trip.photo.jpg" gives "trip.photo". */
export function stem(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name || "photo";
}

/** "beach.jpg" exported as WebP is "beach-masklight.webp", as in the desktop app. */
export const exportName = (photo: string, format: ExportFormat) =>
  `${stem(photo)}-masklight${EXTENSIONS[format]}`;

/** "beach.jpg" saves as the project "beach.masklight". */
export const projectName = (photo: string) => `${stem(photo)}.masklight`;

/** Whether a dropped or chosen file is a project, by its name. */
export const isProject = (name: string) =>
  name.toLowerCase().endsWith(".masklight");

/** The MIME type of an export format, for the download. */
export const imageType = (format: ExportFormat) => TYPES[format];

/** Hands bytes to the browser as a download. */
export function download(
  bytes: Uint8Array<ArrayBuffer>,
  name: string,
  type: string,
): void {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The download has started by now. The URL is freed a little later for slower browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
