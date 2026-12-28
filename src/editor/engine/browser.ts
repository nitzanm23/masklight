/**
 * MaskLight: the engine of the web app, which calls Python in a Web Worker.
 *
 * Each call sends a message to the worker and returns a promise that settles when the worker
 * answers. The worker runs one call at a time, in the order they were sent.
 */

import { download, exportName, imageType, projectName } from "../files";
import type { Effect, MaskDocument, Region } from "../model";
import type { Call, Reply, Request, Value } from "./protocol";
import type { Engine, ExportFormat, Opened, Saved, Versions } from "./types";

/** The part of Worker the engine uses, so tests can pass a fake one. */
export interface WorkerLike {
  postMessage(message: Request, transfer: Transferable[]): void;
  onmessage: ((event: MessageEvent<Reply>) => void) | null;
}

interface Pending {
  resolve: (value: Value) => void;
  reject: (error: Error) => void;
}

const jpeg = (bytes: Value) =>
  new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/jpeg" });

/** The web app's engine: Python in a Web Worker, one call at a time. */
export class BrowserEngine implements Engine {
  readonly kind = "browser";
  readonly ready: Promise<Versions>;
  onStatus?: (message: string | null) => void;
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private photoName = "photo";

  constructor(
    private worker: WorkerLike,
    private save: typeof download = download,
  ) {
    this.ready = new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.kind === "ready") resolve(data.versions);
        else if (data.kind === "failed") reject(new Error(data.message));
        else if (data.kind === "status") this.onStatus?.(data.message);
        else this.settle(data);
      };
    });
  }

  async openPhoto(name: string, bytes: Uint8Array): Promise<Opened> {
    const opened = await this.json<Opened>("open_photo", [name, bytes]);
    this.photoName = opened.name;
    return opened;
  }

  async openProject(bytes: Uint8Array): Promise<Opened> {
    const opened = await this.json<Opened>("open_project", [bytes]);
    this.photoName = opened.name;
    return opened;
  }

  findFaces(firstId: number): Promise<Region[]> {
    return this.json<Region[]>("find_faces", [firstId]);
  }

  async preview(doc: MaskDocument): Promise<Blob> {
    return jpeg(await this.call("preview", [JSON.stringify(doc)]));
  }

  async original(): Promise<Blob> {
    return jpeg(await this.call("original", []));
  }

  async thumbnails(): Promise<Record<Effect, Blob>> {
    const found = (await this.call("thumbnails", [])) as Record<
      string,
      Uint8Array<ArrayBuffer>
    >;
    return Object.fromEntries(
      Object.entries(found).map(([effect, bytes]) => [effect, jpeg(bytes)]),
    ) as Record<Effect, Blob>;
  }

  async exportImage(doc: MaskDocument, format: ExportFormat): Promise<Saved> {
    const bytes = await this.call("export", [JSON.stringify(doc), format]);
    const name = exportName(this.photoName, format);
    this.save(bytes as Uint8Array<ArrayBuffer>, name, imageType(format));
    return { name };
  }

  async saveProject(doc: MaskDocument): Promise<Saved> {
    const bytes = await this.call("save_project", [JSON.stringify(doc)]);
    const name = projectName(this.photoName);
    this.save(bytes as Uint8Array<ArrayBuffer>, name, "application/zip");
    return { name };
  }

  private async json<T>(call: Call, args: Request["args"]): Promise<T> {
    return JSON.parse((await this.call(call, args)) as string) as T;
  }

  private call(call: Call, args: Request["args"]): Promise<Value> {
    const id = this.nextId++;
    return new Promise<Value>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.worker.postMessage({ id, call, args }, []);
    });
  }

  private settle(reply: Extract<Reply, { id: number }>) {
    const waiting = this.pending.get(reply.id);
    if (!waiting) return;
    this.pending.delete(reply.id);
    if (reply.kind === "error") waiting.reject(new Error(reply.message));
    else waiting.resolve(reply.value);
  }
}

/** Starts Python in a Web Worker, and the engine that talks to it. */
export const startBrowserEngine = () =>
  new BrowserEngine(
    new Worker(new URL("./worker.ts", import.meta.url), { type: "module" }),
  );
