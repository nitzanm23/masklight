/**
 * MaskLight: DOM helpers for the stage and the keyboard: SVG elements for the stage's overlay,
 * and a test for whether a key press belongs to a text field.
 */

const SVG = "http://www.w3.org/2000/svg";

/** An SVG element for the canvas overlay. */
export function s<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attributes: Record<string, string | number | undefined> = {},
): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes))
    if (value !== undefined) element.setAttribute(key, String(value));
  return element;
}

/** Whether a key press belongs to a text field or a slider, so shortcuts leave it alone. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLInputElement &&
      target.type !== "checkbox" &&
      target.type !== "radio")
  );
}
