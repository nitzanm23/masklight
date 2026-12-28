/**
 * MaskLight: the contents of the About and Keyboard shortcuts dialogs.
 */

import { t } from "../../i18n";
import { h } from "../dom";
import { credit } from "./credit";

/** The shortcuts as they show on this computer: ⌘ on a Mac, Ctrl elsewhere. */
export function shortcutRows(mac: boolean): [string, string][] {
  const command = mac ? "⌘" : "Ctrl";
  const { arrows, keys } = t().shortcuts;
  return [
    ["V, R, E", keys.tools],
    ["F", keys.faces],
    ["C", keys.compare],
    [arrows, keys.move],
    ["Delete", keys.remove],
    ["Escape", keys.clear],
    ["+, -", keys.zoom],
    ["0, 1", keys.fit],
    [`${command} Z`, keys.undo],
    [mac ? "⌘ Shift Z" : "Ctrl Y", keys.redo],
    [`${command} O, S, E`, keys.files],
  ];
}

/** The shortcuts as a list of keys and what they do. */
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

/** The versions Python reported, the source code link, and the credit lines. */
export function aboutBody(versions: Record<string, string>): HTMLElement {
  const rows: [string, string][] = [
    ["MaskLight", versions.masklight ?? ""],
    ["Python", versions.python ?? ""],
    ["NumPy", versions.numpy ?? ""],
    ["Pillow", versions.pillow ?? ""],
    ["OpenCV", versions.opencv ?? t().about.opencvLater],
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
        t().about.source,
      ),
    ),
    credit("about-credit"),
  );
}
