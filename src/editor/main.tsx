/**
 * MaskLight: the entry point of the editor, in the desktop app and on the website.
 *
 * The same page runs in both. In the desktop app pywebview adds window.pywebview, and the
 * editor talks to the app's Python. On the website it starts Python in a Web Worker instead.
 * The desktop build sets __DESKTOP__, so it leaves Pyodide out of its bundle entirely.
 *
 * Before the editor renders, it picks its language (i18n/index.ts) and sets the page's
 * direction. Switching later goes through setLanguage, which the store calls. Heebo carries the
 * Hebrew letters, after Geist in the font stack, and its files load only when Hebrew is shown.
 * React then takes over the root, in place of the start-up screen app/index.html shows.
 */

import "@fontsource-variable/geist";
import "@fontsource-variable/heebo";
import "../styles/editor.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import {
  applyLanguage,
  browserStorage,
  editorLanguage,
  rememberLanguage,
} from "../i18n";
import samples from "../samples.json";
import { App } from "./components/App";
import type { DesktopApi } from "./engine/desktop";
import type { Engine } from "./engine/types";
import type { KeyValueStore } from "./settings";
import { EditorStore } from "./store";

// __DESKTOP__ is a constant in each build, so the bundler drops the branch the build never
// takes, and with it that engine's code.
async function start(): Promise<{
  engine: Engine;
  storage: KeyValueStore | null;
  api?: DesktopApi;
}> {
  if (__DESKTOP__) {
    const { DesktopEngine, DesktopStorage, waitForDesktop } =
      await import("./engine/desktop");
    const api = await waitForDesktop();
    return {
      engine: new DesktopEngine(api),
      storage: await DesktopStorage.load(api),
      api,
    };
  } else {
    const { startBrowserEngine } = await import("./engine/browser");
    return { engine: startBrowserEngine(), storage: browserStorage() };
  }
}

const { engine, storage, api } = await start();
const lang = editorLanguage(location.search, storage, navigator.languages);
applyLanguage(document, lang);
void api?.set_language(lang);
// A ?lang= link picks the language like the switch does, and leaves the address clean.
if (new URLSearchParams(location.search).has("lang")) {
  rememberLanguage(storage, lang);
  history.replaceState(null, "", location.pathname + location.hash);
}

const base = import.meta.env.BASE_URL;
const store = new EditorStore({
  engine,
  base,
  samples,
  sites: { en: base, he: `${base}he/` },
  storage,
  fetchBytes: async (url) =>
    new Uint8Array(await (await fetch(url)).arrayBuffer()),
  reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  mac: /Mac|iPhone|iPad/.test(navigator.userAgent),
  lang,
  setLanguage: (next) => {
    applyLanguage(document, next);
    rememberLanguage(storage, next);
    void api?.set_language(next);
  },
});

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
void store.start();
