// @vitest-environment happy-dom
/**
 * MaskLight: editor tests.
 *
 * Runs the whole editor with a fake engine and checks what a person sees and does, found the way
 * a person finds it, by role and name: opening a sample, the faces it finds, adding and changing
 * layers, undo, the tools, saving, the More menu, and switching language in place.
 */

import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/editor/components/App";
import type { Engine, Opened } from "../src/editor/engine/types";
import type { MaskDocument, Region } from "../src/editor/model";
import { EditorStore } from "../src/editor/store";
import { applyLanguage, type Lang } from "../src/i18n";

// happy-dom has no ResizeObserver, object URLs for blobs, or pointer capture, which the stage
// and Radix use.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
URL.createObjectURL = () => "blob:preview";
URL.revokeObjectURL = () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => {};

const face: Region = {
  id: "r1",
  shape: "ellipse",
  x: 20,
  y: 30,
  width: 40,
  height: 50,
  feather: 5,
};

function fakeEngine(kind: "browser" | "desktop" = "browser") {
  const previews: MaskDocument[] = [];
  const saved: MaskDocument[] = [];
  const engine: Engine = {
    kind,
    ready: Promise.resolve({ python: "3.14.2", masklight: "2.0.0" }),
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

/** Lets the store's promises and React's updates settle. */
const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i++)
      await new Promise((resolve) => setTimeout(resolve, 0));
  });

async function start(
  kind: "browser" | "desktop" = "browser",
  lang: Lang = "en",
) {
  applyLanguage(document, lang);
  const fake = fakeEngine(kind);
  const setLanguage = vi.fn((next: Lang) => applyLanguage(document, next));
  const store = new EditorStore({
    engine: fake.engine,
    base: "/",
    samples: [{ id: "person", label: "Portrait", width: 853, height: 1280 }],
    sites: { en: "/", he: "/he/" },
    storage: null,
    fetchBytes: async () => new Uint8Array([1]),
    reduceMotion: true,
    mac: false,
    lang,
    setLanguage,
  });
  const view = render(<App store={store} />);
  await act(() => store.start());
  await settle();
  return { ...fake, store, setLanguage, view, user: userEvent.setup() };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const app = () => document.querySelector(".app") as HTMLElement;
const unsavedMark = () =>
  screen.getByText("person.webp").className.includes("after:content");

async function openSample(user: ReturnType<typeof userEvent.setup>) {
  await user.click(button(/^Open the sample photo|^פתיחת התמונה לדוגמה/));
  await settle();
}

/** Opens More and picks a command by its words. */
async function fromMore(
  user: ReturnType<typeof userEvent.setup>,
  more: string,
  item: string,
) {
  await user.click(button(more));
  await user.click(await screen.findByRole("menuitem", { name: item }));
  await settle();
}

afterEach(() => {
  cleanup();
  window.matchMedia = matchMediaOf(false);
});

/** A matchMedia whose narrow query matches or not. */
function matchMediaOf(narrow: boolean) {
  return (query: string) =>
    ({
      matches: narrow && query === "(max-width: 899px)",
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
}
window.matchMedia = matchMediaOf(false);

describe("the editor", () => {
  it("starts with the welcome card and the controls that need a photo turned off", async () => {
    await start();
    expect(app().dataset.state).toBe("empty");
    expect(
      screen.getByRole("heading", { name: "Open a photo to start" }),
    ).toBeInTheDocument();
    expect(button("Export")).toBeDisabled();
    expect(screen.getByText(/Portfolio demonstration/)).toBeInTheDocument();
  });

  it("opens a sample, finds its face, and shows the region", async () => {
    const { previews, user } = await start();
    await openSample(user);
    expect(app().dataset.state).toBe("editing");
    expect(screen.getByText("person.webp")).toBeInTheDocument();
    expect(document.querySelectorAll(".region")).toHaveLength(1);
    expect(button(/^Region 1/)).toBeInTheDocument();
    expect(previews.at(-1)?.regions).toHaveLength(1);
    // The search was part of opening, so there is nothing to undo and nothing unsaved.
    expect(button("Undo")).toBeDisabled();
    expect(unsavedMark()).toBe(false);
  });

  it("adds a layer outside the face, changes it, and undoes the change", async () => {
    const { previews, user } = await start();
    await openSample(user);
    await user.click(button("Pixelate"));
    await settle();
    expect(previews.at(-1)?.layers[0]).toMatchObject({
      effect: "pixelate",
      area: "outside",
      amount: 28,
    });
    expect(unsavedMark()).toBe(true);

    await user.click(screen.getByRole("radio", { name: "Inside" }));
    await settle();
    expect(previews.at(-1)?.layers[0]?.area).toBe("inside");

    await user.keyboard("{Control>}z{/Control}");
    await settle();
    expect(previews.at(-1)?.layers[0]?.area).toBe("outside");
  });

  it("moves a layer's amount with the slider's keys", async () => {
    const { previews, user } = await start();
    await openSample(user);
    await user.click(button("Blur"));
    await settle();
    const slider = screen.getByRole("slider", { name: "Amount" });
    expect(slider).toHaveAttribute("aria-valuetext", "16 px");
    slider.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    await settle();
    expect(previews.at(-1)?.layers[0]?.amount).toBe(18);
    expect(slider).toHaveAttribute("aria-valuetext", "18 px");
  });

  it("joins a slider drag into one step to undo", async () => {
    const { store, previews, user } = await start();
    await openSample(user);
    await user.click(button("Blur"));
    await settle();
    const id = store.getSnapshot().doc?.layers[0]?.id as string;
    act(() => {
      for (const value of [20, 30, 40]) store.layerAmount(id, value, true);
      store.layerAmount(id, 40, false);
    });
    await settle();
    expect(previews.at(-1)?.layers[0]?.amount).toBe(40);
    await user.keyboard("{Control>}z{/Control}");
    await settle();
    expect(previews.at(-1)?.layers[0]?.amount).toBe(16);
  });

  it("removes the selected region with Delete, and takes it out of the stage", async () => {
    const { user } = await start();
    await openSample(user);
    await user.click(button(/^Region 1/));
    expect(document.querySelector(".region.selected")).not.toBeNull();
    // The focus leaves the row, as it would after picking the region on the photo.
    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard("{Delete}");
    await settle();
    expect(document.querySelectorAll(".region")).toHaveLength(0);
    expect(screen.getByText(/No regions yet/)).toBeInTheDocument();
  });

  it("switches tools with their keys", async () => {
    const { user } = await start();
    await openSample(user);
    await user.keyboard("r");
    expect(button("Draw a rectangle")).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Escape}");
    expect(button("Select and move")).toHaveAttribute("aria-pressed", "true");
  });

  it("saves a project, which clears the unsaved mark", async () => {
    const { saved, user } = await start();
    await openSample(user);
    await user.click(button("Sepia"));
    await settle();
    await user.click(button("Save"));
    await settle();
    expect(saved).toHaveLength(1);
    expect(unsavedMark()).toBe(false);
    expect(screen.getByText("Downloaded a.masklight.")).toBeInTheDocument();
  });

  it("exports in the format chosen in its dialog", async () => {
    const { engine, user } = await start();
    const exportImage = vi.spyOn(engine, "exportImage");
    await openSample(user);
    await user.click(button("Export"));
    const dialog = await screen.findByRole("dialog", {
      name: "Export the photo",
    });
    await user.click(within(dialog).getByRole("radio", { name: /WebP/ }));
    await user.click(within(dialog).getByRole("button", { name: "Export" }));
    await settle();
    expect(exportImage).toHaveBeenCalledWith(expect.anything(), "webp");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks before opening another photo over unsaved edits", async () => {
    const { user } = await start();
    await openSample(user);
    await user.click(button("Sepia"));
    await settle();
    await user.click(button("Open"));
    const dialog = await screen.findByRole("dialog");
    // Enter never discards edits by accident: the dialog opens on Keep.
    expect(within(dialog).getByRole("button", { name: /Keep/ })).toHaveFocus();
    await user.keyboard("{Escape}");
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(unsavedMark()).toBe(true);
  });

  it("shows the logo as a link on the website and as a plain logo in the desktop app", async () => {
    await start("browser");
    expect(
      screen.getByRole("link", { name: "MaskLight home" }),
    ).toBeInTheDocument();
    cleanup();
    await start("desktop");
    expect(screen.getByRole("img", { name: "MaskLight" })).toBeInTheDocument();
    expect(screen.queryByText(/Portfolio demonstration/)).toBeNull();
  });
});

describe("the controls", () => {
  it("toggle the fit button between the actual size and fitting the photo", async () => {
    const { user } = await start();
    await openSample(user);
    await user.click(button("Actual size (100%)"));
    expect(screen.getByText("100%")).toBeInTheDocument();
    await user.click(button("Fit the photo to the window"));
    expect(screen.getByText(/^Fit /)).toBeInTheDocument();
  });

  it("link back to the product page on the website only", async () => {
    await start("browser");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/",
    );
    cleanup();
    await start("desktop");
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();
  });

  it("credit NM Dev in About the same way as every footer", async () => {
    const { user } = await start("desktop");
    await fromMore(user, "More", "About MaskLight");
    const dialog = screen.getByRole("dialog", { name: "About MaskLight" });
    const lines = [...dialog.querySelectorAll("footer p")].map(
      (p) => p.textContent,
    );
    expect(lines[0]).toBe("Desktop and web app · Portfolio demonstration");
    expect(lines[1]).toMatch(/^© \d{4} MaskLight\. Built by \u00a0NM Dev\.$/);
    expect(
      within(dialog).getByRole("link", { name: /NM Dev/ }),
    ).toHaveAttribute("href", "https://nm-dev.com");
    // The dialog opens on its Close button, not on the first link.
    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();
  });
});

describe("the panel on a phone", () => {
  it("offers Redo in More, since the top bar has no room for it there", async () => {
    window.matchMedia = matchMediaOf(true);
    const { previews, user } = await start();
    await openSample(user);
    await user.click(button("Pixelate"));
    await settle();
    await user.keyboard("{Control>}z{/Control}");
    await settle();
    expect(previews.at(-1)?.layers).toHaveLength(0);
    await fromMore(user, "More", "Redo");
    expect(previews.at(-1)?.layers[0]?.effect).toBe("pixelate");
  });

  it("marks the tab it shows", async () => {
    const { user } = await start();
    await openSample(user);
    await user.click(screen.getByRole("tab", { name: "Effects" }));
    expect(screen.getByRole("tab", { name: "Effects" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: /^Layers/ })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });
});

describe("the editor in Hebrew", () => {
  it("builds every control in Hebrew, right to left", async () => {
    const { user } = await start("browser", "he");
    expect(document.documentElement.dir).toBe("rtl");
    expect(
      screen.getByRole("heading", { name: "פתחו תמונה כדי להתחיל" }),
    ).toBeInTheDocument();
    expect(button("ייצוא")).toBeInTheDocument();
    expect(screen.getByText("דיוקן")).toBeInTheDocument();
    await openSample(user);
    expect(
      screen.getByRole("img", { name: "person.webp, עם העריכות" }),
    ).toBeInTheDocument();
    expect(button("שחור־לבן")).toBeInTheDocument();
    await user.click(button("בהירות"));
    await settle();
    // A negative amount keeps its sign before the number inside Hebrew text.
    expect(
      screen.getByText("\u206635\u2069, מחוץ לאזור אחד"),
    ).toBeInTheDocument();
  });

  it("switches language from More in place, keeping the photo, its edits, and their history", async () => {
    const { previews, setLanguage, user } = await start("browser", "en");
    await openSample(user);
    await user.click(button("Blur"));
    await settle();
    await user.click(button("More"));
    const item = await screen.findByRole("menuitem", { name: "עברית" });
    expect(item).toHaveAttribute("lang", "he");
    await user.click(item);
    await settle();

    // No question about unsaved edits: nothing is lost.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(setLanguage).toHaveBeenCalledWith("he");
    expect(document.documentElement.dir).toBe("rtl");
    expect(button("ייצוא")).toBeInTheDocument();
    expect(screen.getByText("person.webp")).toBeInTheDocument();
    expect(screen.getByText(/מחוץ לאזור אחד/)).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "person.webp, עם העריכות" }),
    ).toBeInTheDocument();
    expect(button("עוד")).toHaveFocus();
    expect(unsavedMark()).toBe(true);

    // The history came along: undo removes the layer added before the switch.
    await user.keyboard("{Control>}z{/Control}");
    await settle();
    expect(previews.at(-1)?.layers).toHaveLength(0);
  });

  it("switches back, with one set of controls on the page", async () => {
    const { user } = await start("browser", "he");
    await fromMore(user, "עוד", "English");
    await fromMore(user, "More", "עברית");
    expect(document.documentElement.lang).toBe("he");
    expect(screen.getAllByRole("button", { name: "עוד" })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "פתחו תמונה כדי להתחיל" }),
    ).toBeInTheDocument();
  });

  it("shows the engine's known errors in Hebrew", async () => {
    const { engine, user } = await start("browser", "he");
    engine.openPhoto = async () => {
      throw new Error("This file is not a photo MaskLight can open.");
    };
    await openSample(user);
    expect(
      screen.getByText("MaskLight לא יכול לפתוח את הקובץ הזה כתמונה."),
    ).toBeInTheDocument();
  });
});
