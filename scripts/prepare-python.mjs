/**
 * MaskLight: puts the Python runtime in public/python/ before "vite dev", "vite build" and the
 * tests.
 *
 * - Pyodide (Python compiled to WebAssembly) is copied from node_modules, with its shared memory
 *   made on first use (scripts/lazy-memory.mjs).
 * - NumPy, Pillow, and OpenCV are Pyodide's own builds of them. They are downloaded once from
 *   Pyodide's package host and checked against the SHA-256 in pyodide-lock.json, the list that
 *   ships with this exact Pyodide version.
 *
 * Everything ends up on the site itself, so the page never loads Python from a CDN. The masklight
 * package is not copied here: the worker imports its .py files straight from python/src/.
 */

import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { lazySharedMemory } from "./lazy-memory.mjs";

const OUT = "public/python";
const PYODIDE = "node_modules/pyodide";

const PYODIDE_FILES = [
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
];

// The packages the page loads, by their name in pyodide-lock.json.
const PACKAGES = { numpy: "numpy", pillow: "pillow", opencv: "opencv-python" };

/** @type {{ version: string }} */
const { version } = JSON.parse(readFileSync(`${PYODIDE}/package.json`, "utf8"));

/** @type {{ packages: Record<string, { file_name: string, sha256: string }> }} */
const lock = JSON.parse(readFileSync(`${PYODIDE}/pyodide-lock.json`, "utf8"));

/** @param {Uint8Array} bytes */
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

mkdirSync(`${OUT}/pyodide`, { recursive: true });
for (const file of PYODIDE_FILES)
  copyFileSync(`${PYODIDE}/${file}`, `${OUT}/pyodide/${file}`);

// Pyodide's JavaScript is copied through the change, and written only when it differs.
const loader = lazySharedMemory(
  readFileSync(`${PYODIDE}/pyodide.asm.mjs`, "utf8"),
);
if (!loader.changed)
  console.warn("Pyodide's shared memory code changed: copied it unchanged");
const asm = `${OUT}/pyodide/pyodide.asm.mjs`;
if (!existsSync(asm) || readFileSync(asm, "utf8") !== loader.code)
  writeFileSync(asm, loader.code);

/** @type {Record<string, string>} */
const runtime = {};
for (const [key, name] of Object.entries(PACKAGES)) {
  const entry = lock.packages[name];
  if (!entry) throw new Error(`${name} is not in this Pyodide's package list`);
  const path = `${OUT}/${entry.file_name}`;
  if (!existsSync(path) || sha256(readFileSync(path)) !== entry.sha256) {
    console.log(`Downloading ${entry.file_name}`);
    const url = `https://cdn.jsdelivr.net/pyodide/v${version}/full/${entry.file_name}`;
    const response = await fetch(url);
    if (!response.ok)
      throw new Error(`${name} download failed: HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (sha256(bytes) !== entry.sha256)
      throw new Error(`${name} does not match its SHA-256`);
    writeFileSync(path, bytes);
  }
  runtime[key] = entry.file_name;
}

// The worker reads the file names from here, so a Pyodide update needs no code change.
writeFileSync(`${OUT}/runtime.json`, JSON.stringify(runtime, null, 2) + "\n");
console.log("Python runtime ready in public/python/");
