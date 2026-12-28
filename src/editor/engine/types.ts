/**
 * MaskLight: what the editor needs from the Python engine.
 *
 * Two classes do this. DesktopEngine calls the Python of the desktop app through pywebview,
 * and BrowserEngine calls the same Python in a Web Worker through Pyodide. The editor only
 * sees this interface, so it is the same code in both places.
 */

import type { Effect, MaskDocument, Region } from "../model";

export type ExportFormat = "png" | "jpeg" | "webp";

export interface PhotoInfo {
  name: string;
  width: number;
  height: number;
}

/** What opening a file gives back. A project also brings its saved document. */
export interface Opened extends PhotoInfo {
  document?: MaskDocument;
}

/** A file the engine saved or downloaded. */
export interface Saved {
  name: string;
  /** Where it went on the computer. The browser does not say where downloads go. */
  path?: string;
}

export interface BatchProgress {
  done: number;
  total: number;
  name: string;
}

export interface BatchResult {
  saved: number;
  skipped: { name: string; error: string }[];
  folder: string;
}

/** The versions shown in the About panel. */
export type Versions = Record<string, string>;

export interface Engine {
  /** "desktop" in the app, "browser" on the website. */
  readonly kind: "desktop" | "browser";
  /** Settles when Python is running, with its versions. */
  readonly ready: Promise<Versions>;
  /** Asks for a photo or a project with the computer's own dialog. Desktop only. */
  choose?(): Promise<Opened | null>;
  /** A photo or project the app was started with, such as a double-clicked file. Desktop only. */
  startup?(): Promise<Opened | null>;
  openPhoto(name: string, bytes: Uint8Array): Promise<Opened>;
  openProject(bytes: Uint8Array): Promise<Opened>;
  findFaces(firstId: number): Promise<Region[]>;
  /** The edited photo at working size, as a JPEG. */
  preview(doc: MaskDocument): Promise<Blob>;
  /** The photo with no edits at working size, as a JPEG. */
  original(): Promise<Blob>;
  /** A small square of the photo with each effect, for the effect buttons. */
  thumbnails(): Promise<Record<Effect, Blob>>;
  /** Saves the full-size edited photo. Null when the person cancels. */
  exportImage(doc: MaskDocument, format: ExportFormat): Promise<Saved | null>;
  /** Saves a .masklight project. Save As always asks where. */
  saveProject(doc: MaskDocument, saveAs: boolean): Promise<Saved | null>;
  /** Edits a whole folder of photos with these layers. Desktop only. */
  runBatch?(
    doc: MaskDocument,
    format: ExportFormat,
    faces: boolean,
    progress: (step: BatchProgress) => void,
  ): Promise<BatchResult | null>;
  /** Shows that Python is loading something slow, such as OpenCV in the browser. */
  onStatus?: (message: string | null) => void;
}
