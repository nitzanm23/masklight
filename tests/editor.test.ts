// @vitest-environment happy-dom
/**
 * MaskLight: editor tests.
 *
 * Runs the whole editor with a fake engine and checks what a person sees and does: opening a
 * sample, the faces it finds, adding and changing layers, undo, drawing a region, and saving.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "../src/editor/editor";
import { applyLanguage, type Lang } from "../src/i18n";
import type { Engine, Opened } from "../src/editor/engine/types";
import type { MaskDocument, Region } from "../src/editor/model";

// happy-dom has no ResizeObserver or object URLs for blobs.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
  },
);
URL.createObjectURL = () => "blob:preview";
URL.revokeObjectURL = () => {};

const face: Region = {
  id: "r1",
  shape: "ellipse",
  x: 20,
  y: 30,
  width: 40,
  height: 50,
  feather: 5,
};

const flush = async (times = 20) => {
  for (let i = 0; i < times; i++)
    await new Promise((resolve) => setTimeout(resolve, 0));
};

function fakeEngine(kind: "browser" | "desktop" = "browser") {
  const previews: MaskDocument[] = [];
  const saved: MaskDocument[] = [];
  const engine: Engine = {
    kind,
    ready: Promise.resolve({ python: "3.14.2", masklight: "1.0.0" }),
    openPhoto: async (name): Promise<Opened> => ({
      name,
      width: 100,
      height: 120,
    }),
    openProject: async () => ({ name: "a.jpg", width: 100, height: 120 }),
    findFaces: async (first) => [{ ...face, id: `r${first}` }],
    preview: async (doc) => {
      previews.push(doc);
      return new Blob([]);
    },
    original: async () => new Blob([]),
    thumbnails: async () => ({}) as Awaited<ReturnType<Engine["thumbnails"]>>,
    exportImage: async () => ({ name: "a-masklight.png" }),
    saveProject: async (doc) => {
      saved.push(doc);
      return { name: "a.masklight" };
    },
  };
  return { engine, previews, saved };
}

async function start(
  kind: "browser" | "desktop" = "browser",
  lang: Lang = "en",
  storage: Pick<Storage, "getItem" | "setItem"> | null = null,
) {
  document.body.innerHTML = '<div id="root"></div>';
  applyLanguage(document, lang);
  const fake = fakeEngine(kind);
  const setLanguage = vi.fn((next: Lang) => applyLanguage(document, next));
  new Editor({
    engine: fake.engine,
    root: document.getElementById("root") as HTMLElement,
    base: "/",
    samples: [{ id: "person", label: "Portrait", width: 853, height: 1280 }],
    sites: { en: "/", he: "/he/" },
    storage,
    fetchBytes: async () => new Uint8Array([1]),
    reduceMotion: true,
    mac: false,
    lang,
    setLanguage,
  });
  await flush();
  return { ...fake, setLanguage };
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector(selector) as T;
const $$ = (selector: string) => [
  ...document.querySelectorAll<HTMLElement>(selector),
];
const app = () => $(".app");
const press = (key: string, options: KeyboardEventInit = {}) =>
  window.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, ...options }),
  );

async function openSample() {
  $<HTMLButtonElement>(".sample").click();
  await flush();
}

describe("the editor", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("starts with the welcome card and the controls that need a photo turned off", async () => {
    await start();
    expect(app().dataset.state).toBe("empty");
    expect($(".welcome h2").textContent).toBe("Open a photo to start");
    expect($<HTMLButtonElement>(".bar-button.export").disabled).toBe(true);
    expect($(".welcome-footer").textContent).toContain(
      "Portfolio demonstration",
    );
  });

  it("opens a sample, finds its face, and shows the region", async () => {
    const { previews } = await start();
    await openSample();
    expect(app().dataset.state).toBe("editing");
    expect($(".doc-title .name").textContent).toBe("person.webp");
    expect($$(".region")).toHaveLength(1);
    expect($('[data-key="region:r1"]').textContent).toContain("Region 1");
    expect(previews.at(-1)?.regions).toHaveLength(1);
    // The search was part of opening, so there is nothing to undo and nothing unsaved.
    expect($<HTMLButtonElement>(".bar-button.undo").disabled).toBe(true);
    expect(app().classList.contains("unsaved")).toBe(false);
  });

  it("adds a layer outside the face, changes it, and undoes the change", async () => {
    const { previews } = await start();
    await openSample();
    $<HTMLButtonElement>('[data-key="add:pixelate"]').click();
    await flush();
    expect(previews.at(-1)?.layers[0]).toMatchObject({
      effect: "pixelate",
      area: "outside",
      amount: 28,
    });
    expect(app().classList.contains("unsaved")).toBe(true);

    $<HTMLButtonElement>('[data-key="area:l1:inside"]').click();
    await flush();
    expect(previews.at(-1)?.layers[0]?.area).toBe("inside");

    press("z", { ctrlKey: true });
    await flush();
    expect(previews.at(-1)?.layers[0]?.area).toBe("outside");
  });

  it("joins a slider drag into one step to undo", async () => {
    const { previews } = await start();
    await openSample();
    $<HTMLButtonElement>('[data-key="add:blur"]').click();
    await flush();
    const slider = $<HTMLInputElement>('[data-key="amount:l1"]');
    for (const value of ["20", "30", "40"]) {
      slider.value = value;
      slider.dispatchEvent(new Event("input"));
    }
    slider.dispatchEvent(new Event("change"));
    await flush();
    expect(previews.at(-1)?.layers[0]?.amount).toBe(40);
    press("z", { ctrlKey: true });
    await flush();
    expect(previews.at(-1)?.layers[0]?.amount).toBe(16);
  });

  it("removes the selected region with Delete, and takes it out of the stage", async () => {
    await start();
    await openSample();
    $<HTMLButtonElement>('[data-key="region:r1"]').click();
    expect($(".region.selected")).not.toBeNull();
    press("Delete");
    await flush();
    expect($$(".region")).toHaveLength(0);
    expect($(".hint").textContent).toContain("No regions yet");
  });

  it("switches tools with their keys", async () => {
    await start();
    await openSample();
    press("r");
    expect(
      $('[aria-label="Draw a rectangle"]').getAttribute("aria-pressed"),
    ).toBe("true");
    press("Escape");
    expect(
      $('[aria-label="Select and move"]').getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("saves a project, which clears the unsaved mark", async () => {
    const { saved } = await start();
    await openSample();
    $<HTMLButtonElement>('[data-key="add:sepia"]').click();
    await flush();
    $<HTMLButtonElement>(".bar-button.save").click();
    await flush();
    expect(saved).toHaveLength(1);
    expect(app().classList.contains("unsaved")).toBe(false);
    expect($(".toast").textContent).toBe("Downloaded a.masklight.");
  });

  it("shows the logo as a link on the website and as a plain logo in the desktop app", async () => {
    await start("browser");
    expect($(".brand").tagName).toBe("A");
    await start("desktop");
    expect($(".brand").tagName).toBe("SPAN");
    expect($(".welcome-footer")).toBeNull();
  });
});

describe("the controls", () => {
  it("toggle the fit button between the actual size and fitting the photo", async () => {
    await start();
    await openSample();
    const fit = $<HTMLButtonElement>(".bar-button.fit");
    expect(fit.getAttribute("aria-label")).toBe("Actual size (100%)");
    fit.click();
    expect($(".zoom-value").textContent).toBe("100%");
    expect(fit.getAttribute("aria-label")).toBe("Fit the photo to the window");
    fit.click();
    expect($(".zoom-value").textContent).toMatch(/^Fit /);
  });

  it("link back to the product page on the website only", async () => {
    await start("browser");
    expect($<HTMLAnchorElement>(".bar-button.home").getAttribute("href")).toBe(
      "/",
    );
    await start("desktop");
    expect($(".bar-button.home")).toBeNull();
  });

  it("credit NM Dev in About the same way as every footer", async () => {
    await start("desktop");
    $<HTMLButtonElement>(".bar-button.more").click();
    await flush(2);
    $<HTMLButtonElement>('dialog button[value="about"]').click();
    await flush(2);
    const lines = $$(".about-credit p").map((p) => p.textContent);
    expect(lines[0]).toBe("Desktop and web app · Portfolio demonstration");
    expect(lines[1]).toMatch(/^© \d{4} MaskLight\. Built by \u00a0NM Dev\.$/);
    expect($<HTMLAnchorElement>(".about-credit a").href).toBe(
      "https://nm-dev.com/",
    );
    // The dialog opens on its Close button, not on the first link.
    expect($('dialog button[value="close"]').hasAttribute("autofocus")).toBe(
      true,
    );
  });
});

describe("the panel on a phone", () => {
  it("offers Redo in More, since the top bar has no room for it there", async () => {
    const { previews } = await start();
    await openSample();
    $<HTMLButtonElement>('[data-key="add:pixelate"]').click();
    await flush();
    press("z", { ctrlKey: true });
    await flush();
    expect(previews.at(-1)?.layers).toHaveLength(0);
    const wide = window.matchMedia;
    window.matchMedia = (query: string) =>
      ({
        ...wide(query),
        matches: query === "(max-width: 899px)",
      }) as MediaQueryList;
    try {
      $<HTMLButtonElement>(".bar-button.more").click();
      await flush(2);
      $<HTMLButtonElement>('dialog button[value="redo"]').click();
      await flush();
      expect(previews.at(-1)?.layers[0]?.effect).toBe("pixelate");
    } finally {
      window.matchMedia = wide;
    }
  });

  it("marks the tab it shows", async () => {
    await start();
    await openSample();
    $<HTMLButtonElement>('.sheet-tabs [data-tab="effects"]').click();
    expect($(".panel").dataset.tab).toBe("effects");
    expect(
      $('.sheet-tabs [data-tab="effects"]').getAttribute("aria-selected"),
    ).toBe("true");
    expect(
      $('.sheet-tabs [data-tab="layers"]').getAttribute("aria-selected"),
    ).toBe("false");
  });
});

describe("the editor in Hebrew", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("builds every control in Hebrew, right to left", async () => {
    await start("browser", "he");
    expect(document.documentElement.dir).toBe("rtl");
    expect($(".welcome h2").textContent).toBe("פתחו תמונה כדי להתחיל");
    expect($(".bar-button.export").getAttribute("aria-label")).toBe("ייצוא");
    expect($(".sample span").textContent).toBe("דיוקן");
    await openSample();
    expect($(".stage .photo").getAttribute("alt")).toBe(
      "person.webp, עם העריכות",
    );
    expect($('[data-key="add:grayscale"]').textContent).toBe("שחור־לבן");
    $<HTMLButtonElement>('[data-key="add:brightness"]').click();
    await flush();
    // A negative amount keeps its sign before the number inside Hebrew text.
    expect($(".layer .meta").textContent).toBe(
      "\u206635\u2069, מחוץ לאזור אחד",
    );
  });

  it("switches language from More in place, keeping the photo, its edits and their history", async () => {
    const { previews, setLanguage } = await start("browser", "en");
    await openSample();
    $<HTMLButtonElement>('[data-key="add:blur"]').click();
    await flush();
    $<HTMLButtonElement>(".bar-button.more").click();
    await flush(2);
    const item = $<HTMLButtonElement>('dialog button[value="language"]');
    expect(item.textContent).toBe("עברית");
    expect(item.lang).toBe("he");
    item.click();
    await flush(2);

    // No question about unsaved edits: nothing is lost.
    expect($("dialog[open]")).toBeNull();
    expect(setLanguage).toHaveBeenCalledWith("he");
    expect(document.documentElement.dir).toBe("rtl");
    expect($(".bar-button.export").getAttribute("aria-label")).toBe("ייצוא");
    expect($(".doc-title .name").textContent).toBe("person.webp");
    expect($(".layer .meta").textContent).toContain("מחוץ לאזור אחד");
    expect($(".stage .photo").getAttribute("alt")).toBe(
      "person.webp, עם העריכות",
    );
    expect(document.activeElement).toBe($(".bar-button.more"));
    expect(app().classList.contains("unsaved")).toBe(true);

    // The history came along: undo removes the layer added before the switch.
    press("z", { ctrlKey: true });
    await flush();
    expect(previews.at(-1)?.layers).toHaveLength(0);
  });

  it("switches back, with one set of controls on the page", async () => {
    await start("browser", "he");
    for (const label of ["English", "עברית"]) {
      $<HTMLButtonElement>(".bar-button.more").click();
      await flush(2);
      expect($('dialog button[value="language"]').textContent).toBe(label);
      $<HTMLButtonElement>('dialog button[value="language"]').click();
      await flush(2);
    }
    expect(document.documentElement.lang).toBe("he");
    expect(document.querySelectorAll(".bar-button.more")).toHaveLength(1);
    expect(document.querySelectorAll(".panel")).toHaveLength(1);
    expect(document.querySelectorAll(".welcome")).toHaveLength(1);
    expect($(".welcome h2").textContent).toBe("פתחו תמונה כדי להתחיל");
  });

  it("shows the engine's known errors in Hebrew", async () => {
    const { engine } = await start("browser", "he");
    engine.openPhoto = async () => {
      throw new Error("This file is not a photo MaskLight can open.");
    };
    await openSample();
    expect($(".toast").textContent).toBe(
      "MaskLight לא יכול לפתוח את הקובץ הזה כתמונה.",
    );
  });
});
