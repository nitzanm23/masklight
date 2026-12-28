/**
 * MaskLight: the Python worker of the web app.
 *
 * Starts Pyodide (Python compiled to WebAssembly), installs NumPy and Pillow, writes the
 * masklight package into Python's file system from the repository's own .py files, and runs
 * each Session call the editor sends. OpenCV (11 MB) is installed only for the first face
 * search. It all runs in a Web Worker, so the editor stays responsive while Python works.
 */

import { loadPyodide, type PyodideAPI } from "pyodide";
import { GLUE } from "./glue";
import type { Reply, Request } from "./protocol";

// The package's source files, bundled as text. The desktop/ folder is left out: it needs a
// window, which the browser does not have.
const sources = import.meta.glob<string>("../../../python/src/masklight/*.py", {
  query: "?raw",
  import: "default",
  eager: true,
});

const root = new URL(`${import.meta.env.BASE_URL}python/`, self.location.href);

const post = (reply: Reply, transfer: Transferable[] = []) =>
  self.postMessage(reply, { transfer });

interface Runtime {
  numpy: string;
  pillow: string;
  opencv: string;
}

let runtime: Runtime;
let opencv: Promise<void> | null = null;

async function start(): Promise<PyodideAPI> {
  runtime = (await (
    await fetch(new URL("runtime.json", root))
  ).json()) as Runtime;
  const python = await loadPyodide({
    indexURL: new URL("pyodide/", root).href,
  });
  await python.loadPackage(
    [new URL(runtime.numpy, root).href, new URL(runtime.pillow, root).href],
    {
      messageCallback: () => {},
    },
  );

  python.FS.mkdirTree("/home/pyodide/masklight");
  for (const [path, text] of Object.entries(sources)) {
    const name = path.split("/").pop() ?? "";
    python.FS.writeFile(`/home/pyodide/masklight/${name}`, text);
  }
  python.runPython(GLUE);
  post({ kind: "ready", versions: readVersions(python) });
  return python;
}

function readVersions(python: PyodideAPI): Record<string, string> {
  const found = python.runPython("json.dumps(versions())") as string;
  return JSON.parse(found) as Record<string, string>;
}

/** Installs OpenCV once. Later calls wait for the same install. */
function loadOpenCV(python: PyodideAPI) {
  opencv ??= (async () => {
    post({ kind: "status", message: "Loading OpenCV for the face search" });
    try {
      await python.loadPackage(new URL(runtime.opencv, root).href, {
        messageCallback: () => {},
      });
    } finally {
      post({ kind: "status", message: null });
    }
  })();
  return opencv;
}

/** Python bytes as a Uint8Array of their own, which can be handed to the page without a copy. */
function toBytes(value: unknown): Uint8Array<ArrayBuffer> {
  const proxy = value as { toJs(): Uint8Array; destroy(): void };
  const bytes = proxy.toJs().slice();
  proxy.destroy();
  return bytes;
}

const ready = start();
ready.catch((error: unknown) =>
  post({
    kind: "failed",
    message: error instanceof Error ? error.message : String(error),
  }),
);

self.onmessage = async (event: MessageEvent<Request>) => {
  const { id, call, args } = event.data;
  const python = await ready;
  try {
    if (call === "find_faces") await loadOpenCV(python);
    const result: unknown = python.globals.get(call)(...args);
    if (typeof result === "string") {
      post({ kind: "result", id, value: result });
    } else if (call === "thumbnails") {
      const proxy = result as {
        toJs(o: object): Map<string, unknown>;
        destroy(): void;
      };
      const entries = proxy.toJs({
        dict_converter: (e: [string, unknown][]) => new Map(e),
      });
      const images: Record<string, Uint8Array<ArrayBuffer>> = {};
      for (const [effect, data] of entries)
        images[effect] = (data as Uint8Array).slice();
      proxy.destroy();
      post(
        { kind: "result", id, value: images },
        Object.values(images).map((b) => b.buffer),
      );
    } else {
      const bytes = toBytes(result);
      post({ kind: "result", id, value: bytes }, [bytes.buffer]);
    }
  } catch (error) {
    // Python errors carry the whole traceback. The editor shows only its last line, which is
    // the message the engine wrote, such as "This file is not a photo MaskLight can open.".
    const text = error instanceof Error ? error.message : String(error);
    const lines = text.trim().split("\n");
    const last = lines[lines.length - 1] ?? text;
    post({ kind: "error", id, message: last.replace(/^\w+Error: /, "") });
  }
};
