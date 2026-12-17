/**
 * MaskLight: the entry point of the editor, in the desktop app and on the website.
 *
 * The same page runs in both. In the desktop app pywebview adds window.pywebview, and the
 * editor talks to the app's Python. On the website it starts Python in a Web Worker instead.
 * The desktop build sets __DESKTOP__, so it leaves Pyodide out of its bundle entirely.
 */

import "@fontsource-variable/geist";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/editor/layout.css";
import "../styles/editor/stage.css";
import "../styles/editor/panel.css";
import "../styles/editor/dialogs.css";
// Last, so the narrow layout overrides the wide one
import "../styles/editor/narrow.css";

import samples from "../samples.json";
import { Editor } from "./editor";
import type { Engine } from "./engine/types";

// __DESKTOP__ is a constant in each build, so the bundler drops the branch the build never
// takes, and with it that engine's code
async function createEngine(): Promise<Engine> {
  if (__DESKTOP__) {
    const { DesktopEngine, waitForDesktop } = await import("./engine/desktop");
    return new DesktopEngine(await waitForDesktop());
  } else {
    const { startBrowserEngine } = await import("./engine/browser");
    return startBrowserEngine();
  }
}

/** localStorage, or null where the browser blocks it */
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const root = document.getElementById("root") as HTMLElement;
root.replaceChildren();

new Editor({
  engine: await createEngine(),
  root,
  base: import.meta.env.BASE_URL,
  samples,
  site: import.meta.env.BASE_URL,
  storage: storage(),
  fetchBytes: async (url) =>
    new Uint8Array(await (await fetch(url)).arrayBuffer()),
  reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  mac: /Mac|iPhone|iPad/.test(navigator.userAgent),
});
