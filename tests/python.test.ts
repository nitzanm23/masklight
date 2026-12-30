/**
 * MaskLight: Pyodide tests.
 *
 * Runs the masklight package inside Pyodide, in Node, the way the web app's worker does: the
 * same Pyodide files, the same NumPy, Pillow, and OpenCV builds, the package's .py files written
 * into Python's file system, and the worker's own glue code. Needs public/python/ (npm test
 * prepares it first).
 */

import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { loadPyodide, type PyodideAPI } from "pyodide";
import { beforeAll, describe, expect, it } from "vitest";
import { GLUE } from "../src/editor/engine/glue";
import { SETTINGS, type MaskDocument, type Region } from "../src/editor/model";

let python: PyodideAPI;
const portrait = new Uint8Array(readFileSync("samples/person.jpg"));

/** Calls a glue function the way the worker does. */
const call = (name: string, ...args: unknown[]) =>
  python.globals.get(name)(...args);

const docFor = (
  width: number,
  height: number,
  extra: Partial<MaskDocument> = {},
) =>
  JSON.stringify({
    format: "masklight",
    version: 1,
    width,
    height,
    regions: [],
    layers: [],
    ...extra,
  });

beforeAll(async () => {
  const runtime = JSON.parse(
    readFileSync("public/python/runtime.json", "utf8"),
  ) as Record<string, string>;
  python = await loadPyodide({
    indexURL: resolve("public/python/pyodide") + "/",
  });
  await python.loadPackage(
    [
      resolve("public/python", runtime.numpy as string),
      resolve("public/python", runtime.pillow as string),
    ],
    { messageCallback: () => {} },
  );
  python.FS.mkdirTree("/home/pyodide/masklight");
  for (const name of readdirSync("python/src/masklight").filter((f) =>
    f.endsWith(".py"),
  ))
    python.FS.writeFile(
      `/home/pyodide/masklight/${name}`,
      readFileSync(`python/src/masklight/${name}`, "utf8"),
    );
  python.runPython(GLUE);
  // Loaded later, the way the worker loads it for the first face search.
  python.globals.set(
    "opencv_wheel",
    resolve("public/python", runtime.opencv as string),
  );
}, 120_000);

describe("masklight in Pyodide", () => {
  it("starts without OpenCV, and lists the versions it has", () => {
    const versions = JSON.parse(
      python.runPython("json.dumps(versions())") as string,
    );
    const { version } = JSON.parse(
      readFileSync(resolve("package.json"), "utf8"),
    ) as { version: string };
    expect(versions.masklight).toBe(version);
    expect(versions.python).toMatch(/^3\.1[2-9]/);
    expect(versions.opencv).toBeUndefined();
  });

  it("has the same effect ranges as the editor", () => {
    const python_settings = JSON.parse(
      python.runPython(`
from masklight.effects import SETTINGS
json.dumps({k: [s.label, s.low, s.high, s.default, s.unit] for k, s in SETTINGS.items()})
`) as string,
    );
    const editor = Object.fromEntries(
      Object.entries(SETTINGS).map(([k, s]) => [
        k,
        [s.label, s.low, s.high, s.start, s.unit],
      ]),
    );
    expect(editor).toEqual(python_settings);
  });

  it("opens a photo, renders a preview, and exports every format", () => {
    const opened = JSON.parse(
      call("open_photo", "person.jpg", portrait) as string,
    );
    expect(opened).toEqual({ name: "person.jpg", width: 1024, height: 1536 });
    const doc = docFor(1024, 1536, {
      layers: [
        {
          id: "l1",
          effect: "sepia",
          amount: 80,
          area: "everywhere",
          regions: null,
          visible: true,
        },
      ],
    });
    const bytes = (value: unknown) => (value as { toJs(): Uint8Array }).toJs();
    const preview = bytes(call("preview", doc));
    expect([...preview.slice(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect([...bytes(call("export", doc, "png")).slice(1, 4)]).toEqual([
      0x50, 0x4e, 0x47,
    ]);
    expect(
      new TextDecoder().decode(bytes(call("export", doc, "webp")).slice(8, 12)),
    ).toBe("WEBP");
  });

  it("finds the face once OpenCV is installed", async () => {
    await python.loadPackage(python.globals.get("opencv_wheel") as string, {
      messageCallback: () => {},
    });
    const faces = JSON.parse(call("find_faces", 3) as string);
    expect(faces).toHaveLength(1);
    expect(faces[0]).toMatchObject({ id: "r3", shape: "ellipse" });
    expect(faces[0].feather).toBeGreaterThan(0);
  });

  it("saves a project and opens it again with its edits", () => {
    const regions: Region[] = [
      {
        id: "r1",
        shape: "rectangle",
        x: 10,
        y: 20,
        width: 300,
        height: 200,
        feather: 8,
      },
    ];
    const doc = docFor(1024, 1536, { regions });
    const project = (call("save_project", doc) as { toJs(): Uint8Array })
      .toJs()
      .slice();
    const reopened = JSON.parse(call("open_project", project) as string);
    expect(reopened.name).toBe("person.jpg");
    expect(reopened.document.regions).toEqual(regions);
  });

  it("gives a readable error for a file that is not a photo", () => {
    expect(() =>
      call("open_photo", "notes.txt", new TextEncoder().encode("hello")),
    ).toThrow(/not a photo/);
  });
});
