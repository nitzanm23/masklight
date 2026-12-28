/**
 * MaskLight: the engine of the desktop app, which calls Python through pywebview.
 *
 * pywebview puts each public method of DesktopApi (masklight/desktop/api.py) on
 * window.pywebview.api, as a function that returns a promise. Bytes travel as base64 text,
 * and a problem comes back as { error } instead of an exception, which this class turns into
 * a rejected promise so the editor handles it the same way as in the browser.
 */

import type { Effect, MaskDocument, Region } from "../model";
import type {
  BatchProgress,
  BatchResult,
  Engine,
  ExportFormat,
  Opened,
  Saved,
  Versions,
} from "./types";

type Answer = Record<string, unknown> | null;

/** The methods of DesktopApi the editor calls. */
export interface DesktopApi {
  versions(): Promise<Versions>;
  startup(): Promise<Answer>;
  choose_photo(): Promise<Answer>;
  open_photo(name: string, data: string): Promise<Answer>;
  open_project(data: string): Promise<Answer>;
  find_faces(firstId: number): Promise<Answer>;
  preview(doc: MaskDocument): Promise<Answer>;
  original(): Promise<Answer>;
  thumbnails(): Promise<Answer>;
  export_image(doc: MaskDocument, format: ExportFormat): Promise<Answer>;
  save_project(doc: MaskDocument, saveAs: boolean): Promise<Answer>;
  run_batch(
    doc: MaskDocument,
    format: ExportFormat,
    faces: boolean,
  ): Promise<Answer>;
  settings(): Promise<Record<string, string>>;
  save_setting(key: string, value: string): Promise<null>;
  set_language(lang: string): Promise<null>;
}

declare global {
  interface Window {
    pywebview?: { api: DesktopApi };
  }
}

/** Bytes as base64 text, in steps so a large photo does not overflow the call stack. */
export function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Base64 text back to bytes. */
export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

const jpeg = (text: unknown) =>
  new Blob([fromBase64(text as string)], { type: "image/jpeg" });

/**
 * The editor's settings in the desktop app, kept by Python in a file in the user's settings
 * folder. The web view's own storage would not last: the app's local server starts on a new
 * port each launch, and storage belongs to the address. All settings are read once at the
 * start, so reading stays synchronous like localStorage. Each write goes on to Python.
 */
export class DesktopStorage implements Pick<Storage, "getItem" | "setItem"> {
  private constructor(
    private api: Pick<DesktopApi, "save_setting">,
    private values: Map<string, string>,
  ) {}

  static async load(
    api: Pick<DesktopApi, "settings" | "save_setting">,
  ): Promise<DesktopStorage> {
    const saved = await api.settings().catch(() => ({}));
    return new DesktopStorage(api, new Map(Object.entries(saved)));
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
    void this.api.save_setting(key, value).catch(() => {});
  }
}

/** Throws the engine's message when the answer is { error }. */
function check<T extends Answer>(answer: T): T {
  if (answer && typeof answer.error === "string") throw new Error(answer.error);
  return answer;
}

/** The desktop app's engine: Python behind pywebview's DesktopApi. */
export class DesktopEngine implements Engine {
  readonly kind = "desktop";
  readonly ready: Promise<Versions>;

  constructor(
    private api: DesktopApi,
    private events: Pick<
      Window,
      "addEventListener" | "removeEventListener"
    > = window,
  ) {
    this.ready = api.versions();
  }

  async choose(): Promise<Opened | null> {
    return check(await this.api.choose_photo()) as Opened | null;
  }

  async startup(): Promise<Opened | null> {
    return check(await this.api.startup()) as Opened | null;
  }

  async openPhoto(name: string, bytes: Uint8Array): Promise<Opened> {
    return check(
      await this.api.open_photo(name, toBase64(bytes)),
    ) as unknown as Opened;
  }

  async openProject(bytes: Uint8Array): Promise<Opened> {
    return check(
      await this.api.open_project(toBase64(bytes)),
    ) as unknown as Opened;
  }

  async findFaces(firstId: number): Promise<Region[]> {
    return (check(await this.api.find_faces(firstId)) as { regions: Region[] })
      .regions;
  }

  async preview(doc: MaskDocument): Promise<Blob> {
    return jpeg(check(await this.api.preview(doc))?.image);
  }

  async original(): Promise<Blob> {
    return jpeg(check(await this.api.original())?.image);
  }

  async thumbnails(): Promise<Record<Effect, Blob>> {
    const { images } = check(await this.api.thumbnails()) as {
      images: Record<string, string>;
    };
    return Object.fromEntries(
      Object.entries(images).map(([effect, text]) => [effect, jpeg(text)]),
    ) as Record<Effect, Blob>;
  }

  async exportImage(
    doc: MaskDocument,
    format: ExportFormat,
  ): Promise<Saved | null> {
    return check(await this.api.export_image(doc, format)) as Saved | null;
  }

  async saveProject(doc: MaskDocument, saveAs: boolean): Promise<Saved | null> {
    return check(await this.api.save_project(doc, saveAs)) as Saved | null;
  }

  async runBatch(
    doc: MaskDocument,
    format: ExportFormat,
    faces: boolean,
    progress: (step: BatchProgress) => void,
  ): Promise<BatchResult | null> {
    // Python sends a masklight:batch event after each photo while this call is still running.
    const listener = (event: Event) =>
      progress((event as CustomEvent<BatchProgress>).detail);
    this.events.addEventListener("masklight:batch", listener);
    try {
      return check(
        await this.api.run_batch(doc, format, faces),
      ) as BatchResult | null;
    } finally {
      this.events.removeEventListener("masklight:batch", listener);
    }
  }
}

/** Whether pywebview has finished putting the API's functions on the window. */
const complete = (): boolean =>
  typeof window.pywebview?.api?.versions === "function";

/**
 * pywebview's API, once every function is on it. pywebview creates window.pywebview.api first
 * and adds the functions a moment later, so an early check can find the object still empty. The
 * pywebviewready event usually marks the moment, and a short poll covers a load that missed it.
 */
export function waitForDesktop(): Promise<DesktopApi> {
  return new Promise((resolve) => {
    const check = () => {
      if (!complete()) return false;
      window.removeEventListener("pywebviewready", onReady);
      clearInterval(poll);
      resolve(window.pywebview!.api);
      return true;
    };
    const onReady = () => void check();
    window.addEventListener("pywebviewready", onReady);
    const poll = setInterval(check, 50);
    check();
  });
}
