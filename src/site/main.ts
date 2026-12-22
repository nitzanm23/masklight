/**
 * MaskLight: the product page's script.
 *
 * Runs the before and after slider in the hero and the Menu button on narrow screens, and points
 * the main download button at the installer for this computer. Without JavaScript the page still works: the slider is a
 * plain range input and the button goes to the download section.
 */

import "@fontsource-variable/geist";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/site.css";

import { startMenu } from "./menu";
import { platformOf, type Platform } from "./platform";

const RELEASES =
  "https://github.com/nitzanm23/masklight/releases/latest/download/";

const DOWNLOADS: Record<
  Exclude<Platform, "other">,
  { file: string; label: string; note: string }
> = {
  mac: {
    file: "MaskLight-macOS-AppleSilicon.dmg",
    label: "Download for Mac",
    note: "For Apple silicon. Intel Macs and Windows are in the download section.",
  },
  windows: {
    file: "MaskLight-Windows-Setup.exe",
    label: "Download for Windows",
    note: "Windows 10 or 11, 64-bit. The Mac version is in the download section.",
  },
};

/** The hero slider: the original covers the edited photo up to the seam */
function startCompare(): void {
  const photo = document.querySelector<HTMLElement>("[data-compare]");
  const range = document.querySelector<HTMLInputElement>(
    "[data-compare-range]",
  );
  if (!photo || !range) return;
  const update = () => {
    photo.style.setProperty("--split", `${range.value}%`);
    range.setAttribute(
      "aria-valuetext",
      `Original on the left ${range.value}% of the photo`,
    );
  };
  range.addEventListener("input", update);
  update();
}

/** Points the main button at this computer's installer, when there is one */
function startDownload(): void {
  const platform = platformOf(navigator.userAgent, navigator.maxTouchPoints);
  const button = document.querySelector<HTMLAnchorElement>(
    "[data-download-main]",
  );
  const note = document.querySelector<HTMLElement>("[data-download-note]");
  document.documentElement.dataset.platform = platform;
  if (platform === "other" || !button || !note) return;
  const download = DOWNLOADS[platform];
  button.href = RELEASES + download.file;
  button.textContent = download.label;
  note.textContent = download.note;
}

startCompare();
startDownload();
const header = document.querySelector<HTMLElement>(".site-header");
if (header) startMenu(header, "(max-width: 560px)");
for (const year of document.querySelectorAll("[data-year]"))
  year.textContent = String(new Date().getFullYear());
