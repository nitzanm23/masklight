/**
 * MaskLight: which command a key press asks for.
 *
 * A pure function from a key press to a command name, so the tests can check every shortcut
 * without a page. The editor runs the command. Keys typed into a text field or pressed on a
 * button are left to them.
 */

import { isTyping } from "./dom";

export type Command =
  | "undo"
  | "redo"
  | "open"
  | "save"
  | "save-as"
  | "export"
  | "tool:select"
  | "tool:rectangle"
  | "tool:ellipse"
  | "find-faces"
  | "compare"
  | "zoom-in"
  | "zoom-out"
  | "fit"
  | "actual-size"
  | "clear"
  | "remove-region"
  | `nudge:${number}:${number}`;

export interface KeyContext {
  /** Whether the Command key (Mac) or Ctrl (elsewhere) is the shortcut key. */
  mac: boolean;
  /** Whether a photo is open. */
  editing: boolean;
  /** Whether a region is selected, for Delete and the arrow keys. */
  regionSelected: boolean;
}

type KeyPress = Pick<
  KeyboardEvent,
  "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "target"
>;

const PLAIN: Record<string, Command> = {
  v: "tool:select",
  r: "tool:rectangle",
  e: "tool:ellipse",
  f: "find-faces",
  c: "compare",
  "+": "zoom-in",
  "=": "zoom-in",
  "-": "zoom-out",
  "0": "fit",
  "1": "actual-size",
  escape: "clear",
};

const ARROWS: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  arrowright: [1, 0],
  arrowup: [0, -1],
  arrowdown: [0, 1],
};

/** The command for a key press, or null when the key is not a shortcut here. */
export function commandFor(
  event: KeyPress,
  context: KeyContext,
): Command | null {
  const key = event.key.toLowerCase();
  if (context.mac ? event.metaKey : event.ctrlKey) {
    if (key === "z") return event.shiftKey ? "redo" : "undo";
    if (key === "y") return "redo";
    if (key === "o") return "open";
    if (key === "s") return event.shiftKey ? "save-as" : "save";
    if (key === "e") return "export";
    return null;
  }
  if (!context.editing || event.altKey || isTyping(event.target)) return null;
  // A focused button keeps Space and Enter for itself.
  if (
    event.target instanceof HTMLButtonElement &&
    (key === " " || key === "enter")
  )
    return null;
  if (context.regionSelected) {
    if (key === "delete" || key === "backspace") return "remove-region";
    const arrow = ARROWS[key];
    if (arrow) {
      const step = event.shiftKey ? 10 : 1;
      return `nudge:${arrow[0] * step}:${arrow[1] * step}`;
    }
  }
  return PLAIN[key] ?? null;
}
