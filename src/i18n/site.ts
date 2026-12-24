/**
 * MaskLight: what the product page's script writes, in English and Hebrew.
 *
 * The page's fixed text lives in index.html and page-he.ts. The script adds only a few words:
 * the main download button and its note for this computer, and the hero slider's value.
 */

import type { Lang } from "./lang";

export interface SiteMessages {
  mac: { label: string; note: string };
  windows: { label: string; note: string };
  split(percent: string): string;
}

export const SITE: Record<Lang, SiteMessages> = {
  en: {
    mac: {
      label: "Download for Mac",
      note: "For Apple silicon. Intel Macs and Windows are in the download section.",
    },
    windows: {
      label: "Download for Windows",
      note: "Windows 10 or 11, 64-bit. The Mac version is in the download section.",
    },
    split: (percent) => `Original on the left ${percent}% of the photo`,
  },
  he: {
    mac: {
      label: "להורדה ל־Mac",
      note: "ל־Apple silicon. גרסאות ל־Mac עם Intel ול־Windows נמצאות באזור ההורדות.",
    },
    windows: {
      label: "להורדה ל־Windows",
      note: "Windows 10 או 11, 64 סיביות. הגרסה ל־Mac נמצאת באזור ההורדות.",
    },
    split: (percent) => `המקור מוצג ב־${percent}% השמאליים של התמונה`,
  },
};
