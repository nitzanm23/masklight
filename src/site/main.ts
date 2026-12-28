/**
 * MaskLight: the product page's script.
 *
 * Runs the before and after slider in the hero and the Menu button on narrow screens, and points
 * the main download button at the installer for this computer. Without JavaScript the page still
 * works: the slider is a plain range input and the button goes to the download section. The same
 * script runs the Hebrew page at /he/, in that page's language, and remembers a language picked
 * in the header.
 */

import "@fontsource-variable/geist";
import "@fontsource-variable/heebo";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/site.css";

import { browserStorage, pageLang, rememberLanguagePicks } from "../i18n/lang";
import { SITE } from "../i18n/site";
import { startMenu } from "./menu";
import { platformOf, type Platform } from "./platform";

const RELEASES =
  "https://github.com/nitzanm23/masklight/releases/latest/download/";

const FILES: Record<Exclude<Platform, "other">, string> = {
  mac: "MaskLight-macOS-AppleSilicon.dmg",
  windows: "MaskLight-Windows-Setup.exe",
};

const text = SITE[pageLang(document)];

/** The hero slider: the original covers the edited photo up to the seam. */
function startCompare(): void {
  const photo = document.querySelector<HTMLElement>("[data-compare]");
  const range = document.querySelector<HTMLInputElement>(
    "[data-compare-range]",
  );
  if (!photo || !range) return;
  const update = () => {
    photo.style.setProperty("--split", `${range.value}%`);
    range.setAttribute("aria-valuetext", text.split(range.value));
  };
  range.addEventListener("input", update);
  update();
}

/** Points the main button at this computer's installer, when there is one. */
function startDownload(): void {
  const platform = platformOf(navigator.userAgent, navigator.maxTouchPoints);
  const button = document.querySelector<HTMLAnchorElement>(
    "[data-download-main]",
  );
  const note = document.querySelector<HTMLElement>("[data-download-note]");
  document.documentElement.dataset.platform = platform;
  if (platform === "other" || !button || !note) return;
  button.href = RELEASES + FILES[platform];
  button.textContent = text[platform].label;
  note.textContent = text[platform].note;
}

rememberLanguagePicks(document, browserStorage());
startCompare();
startDownload();
const header = document.querySelector<HTMLElement>(".site-header");
if (header) startMenu(header, "(max-width: 919px)");
for (const year of document.querySelectorAll("[data-year]"))
  year.textContent = String(new Date().getFullYear());
