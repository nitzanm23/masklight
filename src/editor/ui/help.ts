/**
 * MaskLight: the contents of the About and Keyboard shortcuts dialogs.
 */

import { h } from "../dom";
import { credit } from "./credit";

/** The shortcuts as they show on this computer: ⌘ on a Mac, Ctrl elsewhere */
export function shortcutRows(mac: boolean): [string, string][] {
  const command = mac ? "⌘" : "Ctrl";
  return [
    ["V, R, E", "Select, rectangle, ellipse"],
    ["F", "Find faces"],
    ["C", "Compare before and after"],
    ["Arrow keys", "Move the selected region, Shift for 10 pixels"],
    ["Delete", "Remove the selected region"],
    ["Escape", "Clear the selection"],
    ["+, -", "Zoom in, zoom out"],
    ["0, 1", "Fit the photo, actual size"],
    [`${command} Z`, "Undo"],
    [mac ? "⌘ Shift Z" : "Ctrl Y", "Redo"],
    [`${command} O, S, E`, "Open, save, export"],
  ];
}

/** The shortcuts as a list of keys and what they do */
export function shortcutsBody(mac: boolean): HTMLElement {
  return h(
    "dl",
    { class: "shortcut-list" },
    ...shortcutRows(mac).flatMap(([keys, action]) => [
      h("dt", {}, h("kbd", {}, keys)),
      h("dd", {}, action),
    ]),
  );
}

/** The versions Python reported, the source code link, and the credit lines */
export function aboutBody(versions: Record<string, string>): HTMLElement {
  const rows: [string, string][] = [
    ["MaskLight", versions.masklight ?? ""],
    ["Python", versions.python ?? ""],
    ["NumPy", versions.numpy ?? ""],
    ["Pillow", versions.pillow ?? ""],
    ["OpenCV", versions.opencv ?? "Loads with the first face search"],
  ];
  return h(
    "div",
    { class: "about" },
    h(
      "dl",
      { class: "version-list" },
      ...rows.flatMap(([name, version]) => [
        h("dt", {}, name),
        h("dd", {}, version),
      ]),
    ),
    h(
      "p",
      {},
      h(
        "a",
        {
          href: "https://github.com/nitzanm23/masklight",
          target: "_blank",
          rel: "noopener noreferrer",
        },
        "Source code on GitHub",
      ),
    ),
    credit("about-credit"),
  );
}
