/**
 * MaskLight: the two credit lines every NM Dev page ends with.
 *
 * "Desktop and web app · Portfolio demonstration", then
 * "© <year> MaskLight. Built by </> NM Dev.", the same words and mark as the product page's footer.
 * The web app shows them on its welcome card, and both apps show them in About.
 */

import { h } from "../dom";

const SVG = "http://www.w3.org/2000/svg";

/** The </> mark of NM Dev, drawn like the footer's */
function mark(): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  for (const d of ["m18 16 4-4-4-4", "m6 8-4 4 4 4", "m14.5 4-5 16"]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

/** The credit lines, in a footer element with this class */
export function credit(
  className: string,
  year = new Date().getFullYear(),
): HTMLElement {
  return h(
    "footer",
    { class: className },
    h("p", {}, "Desktop and web app · Portfolio demonstration"),
    h(
      "p",
      {},
      `© ${year} MaskLight. Built by `,
      h(
        "a",
        {
          class: "footer-credit",
          href: "https://nm-dev.com",
          target: "_blank",
          rel: "noopener noreferrer",
        },
        mark(),
        "\u00a0NM Dev.",
      ),
    ),
  );
}
