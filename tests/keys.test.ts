// @vitest-environment happy-dom
/**
 * MaskLight: shortcut and settings tests.
 *
 * The keyboard shortcuts and the saved settings, without a page.
 */

import { describe, expect, it } from "vitest";
import { commandFor, type KeyContext } from "../src/editor/keys";
import {
  STORAGE_KEY,
  loadSettings,
  saveSettings,
} from "../src/editor/settings";

const editing: KeyContext = { mac: true, editing: true, regionSelected: false };
const press = (key: string, extra: Partial<KeyboardEvent> = {}) =>
  ({
    key,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    target: document.body,
    ...extra,
  }) as KeyboardEvent;

describe("shortcuts", () => {
  it("use Command on a Mac and Ctrl elsewhere", () => {
    expect(commandFor(press("z", { metaKey: true }), editing)).toBe("undo");
    expect(
      commandFor(press("Z", { metaKey: true, shiftKey: true }), editing),
    ).toBe("redo");
    expect(commandFor(press("z", { ctrlKey: true }), editing)).toBeNull();
    const windows = { ...editing, mac: false };
    expect(commandFor(press("y", { ctrlKey: true }), windows)).toBe("redo");
    expect(
      commandFor(press("s", { ctrlKey: true, shiftKey: true }), windows),
    ).toBe("save-as");
  });

  it("switch tools, zoom, and compare only while a photo is open", () => {
    expect(commandFor(press("r"), editing)).toBe("tool:rectangle");
    expect(commandFor(press("0"), editing)).toBe("fit");
    expect(commandFor(press("1"), editing)).toBe("actual-size");
    expect(commandFor(press("c"), editing)).toBe("compare");
    expect(commandFor(press("r"), { ...editing, editing: false })).toBeNull();
  });

  it("move and remove the selected region", () => {
    const selected = { ...editing, regionSelected: true };
    expect(commandFor(press("ArrowLeft"), selected)).toBe("nudge:-1:0");
    expect(commandFor(press("ArrowDown", { shiftKey: true }), selected)).toBe(
      "nudge:0:10",
    );
    expect(commandFor(press("Backspace"), selected)).toBe("remove-region");
    expect(commandFor(press("ArrowLeft"), editing)).toBeNull();
  });

  it("leave text fields and focused buttons alone", () => {
    const field = document.createElement("input");
    expect(commandFor(press("r", { target: field }), editing)).toBeNull();
    const button = document.createElement("button");
    expect(commandFor(press(" ", { target: button }), editing)).toBeNull();
    expect(commandFor(press("Enter", { target: button }), editing)).toBeNull();
  });
});

describe("settings", () => {
  it("remember the export format, and fall back for anything unknown", () => {
    localStorage.clear();
    expect(loadSettings(localStorage)).toEqual({ format: "png" });
    saveSettings(localStorage, { format: "webp" });
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"format":"webp"}');
    expect(loadSettings(localStorage)).toEqual({ format: "webp" });
    localStorage.setItem(STORAGE_KEY, '{"format":"gif"}');
    expect(loadSettings(localStorage)).toEqual({ format: "png" });
    localStorage.setItem(STORAGE_KEY, "{broken");
    expect(loadSettings(localStorage)).toEqual({ format: "png" });
    expect(loadSettings(null)).toEqual({ format: "png" });
  });
});
