/**
 * MaskLight: Vite config, for the website and for the desktop app's editor.
 *
 * The website (vite build) has two pages: the product page at / and the editor at /app/.
 * DEPLOY_BASE sets the base path, such as /masklight/ on GitHub Pages. Pyodide is left out of
 * dependency pre-bundling, because it loads its WebAssembly files from public/python/ itself.
 *
 * The desktop build (vite build --mode desktop) builds only the editor, with relative paths,
 * into the Python package (python/src/masklight/desktop/ui/), where pywebview serves it. It
 * sets __DESKTOP__, which leaves Pyodide out, and copies only the sample photos from public/.
 * "npm run dev:desktop" serves that same editor with hot reload, for masklight-desktop --ui.
 *
 * The website also gets a Hebrew product page at /he/, made from index.html by
 * scripts/hebrew-page.ts. The editor needs no second page: it picks its language as it starts.
 *
 * The editor is a React app styled with Tailwind CSS. The product page is plain TypeScript and
 * CSS, and Tailwind leaves it alone, since it only reads CSS files that import it. The @ alias
 * points at src/, as shadcn/ui's components expect.
 */

import { cpSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vitest/config";
import { hebrewPage } from "./scripts/hebrew-page.ts";
import { PAGE_HE } from "./src/i18n/page-he.ts";

const DESKTOP_UI = resolve("python/src/masklight/desktop/ui");

/** Removes the head tags only the website needs, between the "Website only" comments. */
const websiteOnly = (): Plugin => ({
  name: "masklight-website-only",
  transformIndexHtml: (html) =>
    html.replace(/\s*<!-- Website only[\s\S]*?<!-- \/Website only -->/, ""),
});

/** Copies the sample photos and the brand files the editor shows into the desktop build. */
const desktopAssets = (): Plugin => ({
  name: "masklight-desktop-assets",
  closeBundle() {
    for (const folder of ["samples", "brand"])
      cpSync(resolve("public", folder), resolve(DESKTOP_UI, folder), {
        recursive: true,
      });
  },
});

export default defineConfig(({ mode, command }) => {
  const desktop = mode === "desktop";
  return {
    root: desktop ? "app" : ".",
    base: desktop ? "./" : process.env.DEPLOY_BASE || "/",
    // The desktop dev server (npm run dev:desktop) still serves public/, for the samples.
    publicDir: desktop
      ? command === "build"
        ? false
        : resolve("public")
      : "public",
    define: { __DESKTOP__: JSON.stringify(desktop) },
    plugins: [
      react(),
      tailwindcss(),
      ...(desktop ? [websiteOnly(), desktopAssets()] : [hebrewPage(PAGE_HE)]),
    ],
    resolve: { alias: { "@": resolve("src") } },
    optimizeDeps: { exclude: ["pyodide"] },
    worker: { format: "es" },
    build: {
      target: "es2022",
      sourcemap: false,
      outDir: desktop ? DESKTOP_UI : "dist",
      emptyOutDir: true,
      rollupOptions: {
        input: desktop
          ? resolve("app/index.html")
          : { site: resolve("index.html"), app: resolve("app/index.html") },
      },
    },
    // Vitest reads this file too. Page tests opt into a simulated browser per file.
    test: {
      include: ["tests/**/*.test.{ts,tsx}"],
      environment: "node",
      restoreMocks: true,
      testTimeout: 60_000,
    },
  };
});
