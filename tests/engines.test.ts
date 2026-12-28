/**
 * MaskLight: engine tests.
 *
 * The two engines with fake ends: a fake worker for the web app, and a fake pywebview API for
 * the desktop app.
 */

import { describe, expect, it, vi } from "vitest";
import { BrowserEngine, type WorkerLike } from "../src/editor/engine/browser";
import {
  DesktopEngine,
  DesktopStorage,
  fromBase64,
  toBase64,
  type DesktopApi,
} from "../src/editor/engine/desktop";
import type { Reply, Request } from "../src/editor/engine/protocol";
import { emptyDocument } from "../src/editor/model";

/** A worker that answers each call with the given function. */
function fakeWorker(
  answer: (request: Request) => Reply,
): WorkerLike & { sent: Request[] } {
  const worker = {
    sent: [] as Request[],
    onmessage: null as WorkerLike["onmessage"],
    postMessage(request: Request) {
      worker.sent.push(request);
      queueMicrotask(() =>
        worker.onmessage?.({ data: answer(request) } as MessageEvent<Reply>),
      );
    },
  };
  return worker;
}

describe("BrowserEngine", () => {
  it("opens a photo and downloads exports and projects under the photo's name", async () => {
    const worker = fakeWorker((request) =>
      request.call === "open_photo"
        ? {
            kind: "result",
            id: request.id,
            value: JSON.stringify({ name: "beach.jpg", width: 4, height: 3 }),
          }
        : { kind: "result", id: request.id, value: new Uint8Array([1, 2, 3]) },
    );
    const save = vi.fn();
    const engine = new BrowserEngine(worker, save);
    expect(await engine.openPhoto("beach.jpg", new Uint8Array([9]))).toEqual({
      name: "beach.jpg",
      width: 4,
      height: 3,
    });
    await engine.exportImage(emptyDocument(4, 3), "jpeg");
    await engine.saveProject(emptyDocument(4, 3));
    expect(save.mock.calls.map((call) => [call[1], call[2]])).toEqual([
      ["beach-masklight.jpg", "image/jpeg"],
      ["beach.masklight", "application/zip"],
    ]);
    expect(worker.sent[1]?.args).toEqual([
      JSON.stringify(emptyDocument(4, 3)),
      "jpeg",
    ]);
  });

  it("rejects with the engine's message, and passes on status and start-up", async () => {
    const worker = fakeWorker((request) => ({
      kind: "error",
      id: request.id,
      message: "Open a photo first.",
    }));
    const engine = new BrowserEngine(worker);
    const status = vi.fn();
    engine.onStatus = status;
    worker.onmessage?.({
      data: { kind: "status", message: "Loading OpenCV" },
    } as unknown as MessageEvent<Reply>);
    worker.onmessage?.({
      data: { kind: "ready", versions: { python: "3.14.2" } },
    } as unknown as MessageEvent<Reply>);
    expect(status).toHaveBeenCalledWith("Loading OpenCV");
    expect(await engine.ready).toEqual({ python: "3.14.2" });
    await expect(engine.findFaces(1)).rejects.toThrow("Open a photo first.");
  });
});

describe("DesktopEngine", () => {
  const api = (overrides: Partial<DesktopApi>) =>
    ({
      versions: async () => ({ python: "3.12.8" }),
      ...overrides,
    }) as DesktopApi;

  it("sends bytes as base64 and turns { error } into a rejection", async () => {
    const big = new Uint8Array(100_000).map((_, i) => i % 251);
    expect(fromBase64(toBase64(big))).toEqual(big);
    const engine = new DesktopEngine(
      api({
        open_photo: async (name, data) =>
          fromBase64(data).length === 100_000
            ? { name, width: 1, height: 1 }
            : null,
        find_faces: async () => ({ error: "Open a photo first." }),
      }),
      new EventTarget() as Window,
    );
    expect(await engine.openPhoto("a.png", big)).toEqual({
      name: "a.png",
      width: 1,
      height: 1,
    });
    await expect(engine.findFaces(1)).rejects.toThrow("Open a photo first.");
  });

  it("treats a cancelled dialog as null, and decodes images to JPEG blobs", async () => {
    const engine = new DesktopEngine(
      api({
        export_image: async () => null,
        preview: async () => ({
          image: toBase64(new Uint8Array([0xff, 0xd8])),
        }),
      }),
      new EventTarget() as Window,
    );
    expect(await engine.exportImage(emptyDocument(1, 1), "png")).toBeNull();
    const preview = await engine.preview(emptyDocument(1, 1));
    expect(preview.type).toBe("image/jpeg");
    expect(preview.size).toBe(2);
  });

  it("reports batch progress from Python's events while the batch runs", async () => {
    const events = new EventTarget();
    const progress = vi.fn();
    const engine = new DesktopEngine(
      api({
        run_batch: async () => {
          const detail = { done: 1, total: 2, name: "a.jpg" };
          events.dispatchEvent(new CustomEvent("masklight:batch", { detail }));
          return { saved: 2, skipped: [], folder: "/out" };
        },
      }),
      events as Window,
    );
    expect(
      await engine.runBatch(emptyDocument(1, 1), "jpeg", true, progress),
    ).toEqual({
      saved: 2,
      skipped: [],
      folder: "/out",
    });
    events.dispatchEvent(new CustomEvent("masklight:batch", { detail: {} }));
    expect(progress).toHaveBeenCalledTimes(1);
  });
});

describe("DesktopStorage", () => {
  it("reads the saved settings once, and sends every write on to Python", async () => {
    const save_setting = vi.fn(async () => null);
    const storage = await DesktopStorage.load({
      settings: async () => ({ "masklight:lang:v1": "he" }),
      save_setting,
    });
    expect(storage.getItem("masklight:lang:v1")).toBe("he");
    expect(storage.getItem("missing")).toBeNull();
    storage.setItem("masklight:settings:v1", '{"format":"jpeg"}');
    expect(storage.getItem("masklight:settings:v1")).toBe('{"format":"jpeg"}');
    expect(save_setting).toHaveBeenCalledWith(
      "masklight:settings:v1",
      '{"format":"jpeg"}',
    );
  });

  it("starts empty when Python cannot read its settings", async () => {
    const storage = await DesktopStorage.load({
      settings: async () => {
        throw new Error("no file");
      },
      save_setting: async () => null,
    });
    expect(storage.getItem("masklight:lang:v1")).toBeNull();
  });
});
