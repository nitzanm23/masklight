/**
 * MaskLight: everything the editor says, in English and Hebrew.
 *
 * The editor builds its controls in code, so all of its words live here: the bars, the panel,
 * the welcome card, the dialogs, and the messages. Messages that take values are functions, so
 * TypeScript checks that both languages take the same values and that neither misses one.
 *
 * The Python engine writes its errors in English. fromEngine() turns the ones a person can meet
 * into the editor's language, and passes any other through as it is.
 */

import type { Area, Effect, Shape } from "../editor/model";
import type { Lang } from "./lang";

export type { Lang };

export interface Messages {
  /** The other language, written in itself, for the switch in More. */
  otherLanguage: string;
  /** An amount with its unit, such as "16 px", "80%" or "-35". */
  amount(value: number, unit: "px" | "%" | ""): string;
  effects: Record<Effect, string>;
  areas: Record<Area, string>;
  shapes: Record<Shape, string>;
  region(number: number): string;
  /** A layer's amount and where it works, such as "16 px, outside 2 regions". */
  layerMeta(amount: string, area: Area, regions: number): string;
  samples: Record<string, string>;
  chrome: {
    noPhoto: string;
    fit: string;
    fitZoom(percent: number): string;
    actualSize: string;
    fitWindow: string;
    home: string;
    homeLabel: string;
    editor: string;
    undo: string;
    redo: string;
    open: string;
    save: string;
    export: string;
    more: string;
    tools: string;
    view: string;
    zoomIn: string;
    zoomOut: string;
    compare: string;
    select: string;
    rectangle: string;
    ellipse: string;
  };
  welcome: {
    title: string;
    text: string;
    open: string;
    drop: string;
    samples: string;
    sample(name: string): string;
    whereBrowser: string;
    whereDesktop: string;
    getDesktop: string;
  };
  credit: { kind: string; built(year: number): string };
  shortcuts: {
    arrows: string;
    keys: {
      tools: string;
      faces: string;
      compare: string;
      move: string;
      remove: string;
      clear: string;
      zoom: string;
      fit: string;
      undo: string;
      redo: string;
      files: string;
    };
  };
  about: { opencvLater: string; source: string };
  panel: {
    tabs: string;
    label: string;
    regions: string;
    layers: string;
    effects: string;
    count(name: string, count: number): string;
    findFaces: string;
    findingFaces: string;
    noRegions: string;
    shapeOf(region: string): string;
    softEdge: string;
    removeRegion: string;
    noLayersWithRegions: string;
    noLayers: string;
    order: string;
    hide: string;
    show: string;
    hideLayer(effect: string): string;
    showLayer(effect: string): string;
    amount: string;
    where(effect: string): string;
    uses: string;
    moveUp: string;
    moveDown: string;
    remove: string;
    addEffect: string;
  };
  formats: Record<"png" | "jpeg" | "webp", string>;
  stage: {
    compare: string;
    split(percent: number): string;
    photo(name: string): string;
  };
  editor: {
    pythonFailed(reason: string): string;
    discardTitle: string;
    discardText(name: string): string;
    keep: string;
    discard: string;
    found(count: number): string;
    noFaces: string;
    saved(name: string): string;
    downloaded(name: string): string;
    exportTitle: string;
    exportText: string;
    cancel: string;
    exportAction: string;
    exporting: string;
    exported(name: string): string;
    batchTitle: string;
    batchText: string;
    batchFaces: string;
    batchFacesNote: string;
    batchKeep: string;
    batchKeepNote: string;
    batchNoRegions: string;
    chooseFolders: string;
    batchStep(done: number, total: number, name: string): string;
    batchDone(saved: number, folder: string, skipped: string[]): string;
    more: string;
    saveAs: string;
    batch: string;
    getDesktop: string;
    shortcuts: string;
    about: string;
    aboutDesktop: string;
    aboutBrowser: string;
    close: string;
    /** Across the window while a file is dragged over it. */
    dropToOpen: string;
  };
  /** The engine's English errors and notes a person can meet, in this language. */
  engine: Record<string, string>;
  /** The same for messages with a name in them, such as a folder. */
  enginePatterns: [RegExp, (...parts: string[]) => string][];
}

const numberIn = (locale: string) => (value: number) =>
  value.toLocaleString(locale);

const n = numberIn("en");

export const en: Messages = {
  otherLanguage: "עברית",
  amount: (value, unit) =>
    unit === "%" ? `${value}%` : unit ? `${value} ${unit}` : String(value),
  effects: {
    blur: "Blur",
    pixelate: "Pixelate",
    grayscale: "Black and white",
    sepia: "Sepia",
    brightness: "Brightness",
    contrast: "Contrast",
    saturation: "Saturation",
    negative: "Negative",
  },
  areas: { outside: "Outside", inside: "Inside", everywhere: "Everywhere" },
  shapes: { ellipse: "Ellipse", rectangle: "Rectangle" },
  region: (number) => `Region ${number}`,
  layerMeta: (amount, area, regions) =>
    area === "everywhere"
      ? `${amount}, everywhere`
      : `${amount}, ${area} ${regions} ${regions === 1 ? "region" : "regions"}`,
  samples: {
    person: "Portrait",
    astronaut: "Astronaut",
    dog: "Dog",
    cat: "Cat",
  },
  chrome: {
    noPhoto: "No photo open",
    fit: "Fit",
    fitZoom: (percent) => `Fit ${percent}%`,
    actualSize: "Actual size (100%)",
    fitWindow: "Fit the photo to the window",
    home: "Home",
    homeLabel: "MaskLight home",
    editor: "MaskLight editor",
    undo: "Undo",
    redo: "Redo",
    open: "Open",
    save: "Save",
    export: "Export",
    more: "More",
    tools: "Tools",
    view: "View",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    compare: "Compare",
    select: "Select and move",
    rectangle: "Draw a rectangle",
    ellipse: "Draw an ellipse",
  },
  welcome: {
    title: "Open a photo to start",
    text: "MaskLight finds the faces for you. Then each layer blurs, pixelates, or tones the photo inside the regions or outside them.",
    open: "Open a photo",
    drop: "or drop a photo or a .masklight project here",
    samples: "Or try a sample photo",
    sample: (name) => `Open the sample photo: ${name}`,
    whereBrowser:
      "Everything runs in this tab with Python and Pyodide. Your photo never leaves your computer. ",
    whereDesktop: "Photos and projects stay on this computer.",
    getDesktop: "Get the desktop app",
  },
  credit: {
    kind: "Desktop and web app · Portfolio demonstration",
    built: (year) => `© ${year} MaskLight. Built by `,
  },
  shortcuts: {
    arrows: "Arrow keys",
    keys: {
      tools: "Select, rectangle, ellipse",
      faces: "Find faces",
      compare: "Compare before and after",
      move: "Move the selected region, Shift for 10 pixels",
      remove: "Remove the selected region",
      clear: "Clear the selection",
      zoom: "Zoom in, zoom out",
      fit: "Fit the photo, actual size",
      undo: "Undo",
      redo: "Redo",
      files: "Open, save, export",
    },
  },
  about: {
    opencvLater: "Loads with the first face search",
    source: "Source code on GitHub",
  },
  panel: {
    tabs: "Panel",
    label: "Regions and layers",
    regions: "Regions",
    layers: "Layers",
    effects: "Effects",
    count: (name, count) => `${name} ${count}`,
    findFaces: "Find faces",
    findingFaces: "Finding faces",
    noRegions:
      "No regions yet. Find the faces, or draw a rectangle or an ellipse on the photo.",
    shapeOf: (region) => `Shape of ${region}`,
    softEdge: "Soft edge",
    removeRegion: "Remove region",
    noLayersWithRegions:
      "Add an effect to start. It works outside the regions, and you can switch it to inside.",
    noLayers:
      "Add an effect to start. Without regions it works on the whole photo.",
    order: "The top layer is drawn last, over the ones below it.",
    hide: "Hide",
    show: "Show",
    hideLayer: (effect) => `Hide ${effect}`,
    showLayer: (effect) => `Show ${effect}`,
    amount: "Amount",
    where: (effect) => `Where ${effect} works`,
    uses: "Regions it uses",
    moveUp: "Move up",
    moveDown: "Move down",
    remove: "Remove",
    addEffect: "Add an effect",
  },
  formats: {
    png: "Every pixel exactly, the largest file",
    jpeg: "Smaller, for sharing and email",
    webp: "The smallest, for websites",
  },
  stage: {
    compare: "Before and after",
    split: (percent) => `Original on the left ${percent}% of the photo`,
    photo: (name) => `${name}, with the edits`,
  },
  editor: {
    pythonFailed: (reason) => `Python could not start: ${reason}`,
    discardTitle: "Discard your edits?",
    discardText: (name) => `${name} has edits that are not saved in a project.`,
    keep: "Keep editing",
    discard: "Discard edits",
    found: (count) => `Found ${count === 1 ? "1 face" : `${n(count)} faces`}.`,
    noFaces: "No faces found. Draw a region on the photo instead.",
    saved: (name) => `Saved ${name}.`,
    downloaded: (name) => `Downloaded ${name}.`,
    exportTitle: "Export the photo",
    exportText: "The full-size photo, with every visible layer.",
    cancel: "Cancel",
    exportAction: "Export",
    exporting: "Exporting the full-size photo.",
    exported: (name) => `Exported ${name}.`,
    batchTitle: "Edit a folder of photos",
    batchText:
      "These layers go on every photo in a folder. You choose the folder with the photos, " +
      "then the folder for the results. The originals are not changed.",
    batchFaces: "Find the faces in each photo",
    batchFacesNote: "For portraits, groups, and pets",
    batchKeep: "Keep these regions",
    batchKeepNote: "Scaled to each photo's size",
    batchNoRegions: "This photo has no regions",
    chooseFolders: "Choose folders",
    batchStep: (done, total, name) => `Editing ${done} of ${total}: ${name}`,
    batchDone: (saved, folder, skipped) =>
      `Saved ${n(saved)} ${saved === 1 ? "photo" : "photos"} to ${folder}.` +
      (skipped.length
        ? ` Skipped ${skipped.length}: ${skipped.join(", ")}.`
        : ""),
    more: "More",
    saveAs: "Save as a new project",
    batch: "Edit a folder of photos",
    getDesktop: "Get the desktop app",
    shortcuts: "Keyboard shortcuts",
    about: "About MaskLight",
    aboutDesktop:
      "The desktop app runs Python on this computer, in a pywebview window.",
    aboutBrowser:
      "This web app runs the same Python as the desktop app, in your browser through Pyodide.",
    close: "Close",
    dropToOpen: "Drop to open",
  },
  engine: {},
  enginePatterns: [],
};

const h = numberIn("he");

/** Keeps a number with its unit or sign in order inside Hebrew text, such as "-35" or "16 px". */
const ltr = (text: string) => `\u2066${text}\u2069`;

/** Hebrew addresses the reader in the plural, which is the usual gender neutral form. */
export const he: Messages = {
  otherLanguage: "English",
  amount: (value, unit) => ltr(en.amount(value, unit)),
  effects: {
    blur: "טשטוש",
    pixelate: "פיקסול",
    grayscale: "שחור־לבן",
    sepia: "ספיה",
    brightness: "בהירות",
    contrast: "ניגודיות",
    saturation: "רוויה",
    negative: "נגטיב",
  },
  areas: { outside: "בחוץ", inside: "בפנים", everywhere: "בכל התמונה" },
  shapes: { ellipse: "אליפסה", rectangle: "מלבן" },
  region: (number) => `אזור ${number}`,
  layerMeta: (amount, area, regions) => {
    if (area === "everywhere") return `${amount}, בכל התמונה`;
    const where = regions === 1 ? "לאזור אחד" : `ל־${h(regions)} אזורים`;
    return area === "outside"
      ? `${amount}, מחוץ ${where}`
      : `${amount}, בתוך ${regions === 1 ? "אזור אחד" : `${h(regions)} אזורים`}`;
  },
  samples: {
    person: "דיוקן",
    astronaut: "אסטרונאוטית",
    dog: "כלב",
    cat: "חתול",
  },
  chrome: {
    noPhoto: "אין תמונה פתוחה",
    fit: "התאמה",
    fitZoom: (percent) => `התאמה ${percent}%`,
    actualSize: "גודל אמיתי (100%)",
    fitWindow: "התאמת התמונה לחלון",
    home: "דף הבית",
    homeLabel: "דף הבית של MaskLight",
    editor: "העורך של MaskLight",
    undo: "ביטול",
    redo: "ביצוע מחדש",
    open: "פתיחה",
    save: "שמירה",
    export: "ייצוא",
    more: "עוד",
    tools: "כלים",
    view: "תצוגה",
    zoomIn: "הגדלה",
    zoomOut: "הקטנה",
    compare: "השוואה",
    select: "בחירה והזזה",
    rectangle: "ציור מלבן",
    ellipse: "ציור אליפסה",
  },
  welcome: {
    title: "פתחו תמונה כדי להתחיל",
    text: "MaskLight מוצא את הפנים בשבילכם. אחר כך כל שכבה מטשטשת, מפקסלת או משנה את הגוונים בתוך האזורים או מחוצה להם.",
    open: "פתיחת תמונה",
    drop: "או גררו לכאן תמונה או פרויקט \u200e.masklight",
    samples: "או נסו תמונה לדוגמה",
    sample: (name) => `פתיחת התמונה לדוגמה: ${name}`,
    whereBrowser:
      "הכול רץ בלשונית הזו עם Python ו־Pyodide. התמונה אף פעם לא יוצאת מהמחשב שלכם. ",
    whereDesktop: "התמונות והפרויקטים נשארים במחשב הזה.",
    getDesktop: "להורדת האפליקציה למחשב",
  },
  credit: {
    kind: "אפליקציה למחשב ולדפדפן · הדגמה לתיק עבודות",
    built: (year) => `© ${year} MaskLight. נבנה על ידי `,
  },
  shortcuts: {
    arrows: "החצים",
    keys: {
      tools: "בחירה, מלבן, אליפסה",
      faces: "חיפוש פנים",
      compare: "השוואת לפני ואחרי",
      move: "הזזת האזור הנבחר, עם Shift בקפיצות של 10 פיקסלים",
      remove: "הסרת האזור הנבחר",
      clear: "ניקוי הבחירה",
      zoom: "הגדלה, הקטנה",
      fit: "התאמת התמונה, גודל אמיתי",
      undo: "ביטול",
      redo: "ביצוע מחדש",
      files: "פתיחה, שמירה, ייצוא",
    },
  },
  about: {
    opencvLater: "נטען בחיפוש הפנים הראשון",
    source: "קוד המקור ב־GitHub",
  },
  panel: {
    tabs: "לוח",
    label: "אזורים ושכבות",
    regions: "אזורים",
    layers: "שכבות",
    effects: "אפקטים",
    count: (name, count) => `${name} ${count}`,
    findFaces: "חיפוש פנים",
    findingFaces: "מחפש פנים",
    noRegions:
      "עוד אין אזורים. חפשו את הפנים, או ציירו מלבן או אליפסה על התמונה.",
    shapeOf: (region) => `הצורה של ${region}`,
    softEdge: "קצה רך",
    removeRegion: "הסרת האזור",
    noLayersWithRegions:
      "הוסיפו אפקט כדי להתחיל. הוא פועל מחוץ לאזורים, ואפשר להעביר אותו לפעול בתוכם.",
    noLayers: "הוסיפו אפקט כדי להתחיל. בלי אזורים הוא פועל על כל התמונה.",
    order: "השכבה העליונה מצוירת אחרונה, מעל אלה שמתחתיה.",
    hide: "הסתרה",
    show: "הצגה",
    hideLayer: (effect) => `הסתרת שכבת ה${effect}`,
    showLayer: (effect) => `הצגת שכבת ה${effect}`,
    amount: "עוצמה",
    where: (effect) => `איפה שכבת ה${effect} פועלת`,
    uses: "האזורים שהיא משתמשת בהם",
    moveUp: "למעלה",
    moveDown: "למטה",
    remove: "הסרה",
    addEffect: "הוספת אפקט",
  },
  formats: {
    png: "כל פיקסל בדיוק, הקובץ הגדול ביותר",
    jpeg: "קטן יותר, לשיתוף ולדוא״ל",
    webp: "הקטן ביותר, לאתרים",
  },
  stage: {
    compare: "לפני ואחרי",
    split: (percent) => `המקור מוצג ב־${percent}% השמאליים של התמונה`,
    photo: (name) => `${name}, עם העריכות`,
  },
  editor: {
    pythonFailed: (reason) => `לא ניתן היה להפעיל את Python: ${reason}`,
    discardTitle: "לבטל את העריכות?",
    discardText: (name) => `ב־${name} יש עריכות שלא נשמרו בפרויקט.`,
    keep: "להמשיך לערוך",
    discard: "ביטול העריכות",
    found: (count) =>
      count === 1 ? "נמצא פרצוף אחד." : `נמצאו ${h(count)} פרצופים.`,
    noFaces: "לא נמצאו פנים. אפשר לצייר אזור על התמונה במקום.",
    saved: (name) => `${name} נשמר.`,
    downloaded: (name) => `${name} הורד.`,
    exportTitle: "ייצוא התמונה",
    exportText: "התמונה בגודל מלא, עם כל השכבות הגלויות.",
    cancel: "ביטול",
    exportAction: "ייצוא",
    exporting: "מייצא את התמונה בגודל מלא.",
    exported: (name) => `הייצוא של ${name} הסתיים.`,
    batchTitle: "עריכת תיקיית תמונות",
    batchText:
      "השכבות האלה יוחלו על כל תמונה בתיקייה. קודם בוחרים את התיקייה עם התמונות, " +
      "ואחר כך את התיקייה לתוצאות. התמונות המקוריות לא משתנות.",
    batchFaces: "חיפוש הפנים בכל תמונה",
    batchFacesNote: "לדיוקנאות, לקבוצות ולחיות מחמד",
    batchKeep: "שמירה על האזורים האלה",
    batchKeepNote: "בהתאמה לגודל של כל תמונה",
    batchNoRegions: "אין אזורים בתמונה הזו",
    chooseFolders: "בחירת תיקיות",
    batchStep: (done, total, name) => `עורך ${done} מתוך ${total}: ${name}`,
    batchDone: (saved, folder, skipped) =>
      `${saved === 1 ? "תמונה אחת נשמרה" : `${h(saved)} תמונות נשמרו`} בתיקייה ${folder}.` +
      (skipped.length
        ? ` ${h(skipped.length)} דולגו: ${skipped.join(", ")}.`
        : ""),
    more: "עוד",
    saveAs: "שמירה כפרויקט חדש",
    batch: "עריכת תיקיית תמונות",
    getDesktop: "להורדת האפליקציה למחשב",
    shortcuts: "קיצורי מקלדת",
    about: "אודות MaskLight",
    aboutDesktop: "האפליקציה למחשב מריצה את Python במחשב הזה, בחלון pywebview.",
    aboutBrowser:
      "העורך בדפדפן מריץ את אותו Python כמו האפליקציה למחשב, דרך Pyodide.",
    close: "סגירה",
    dropToOpen: "שחררו כדי לפתוח",
  },
  engine: {
    "Loading OpenCV for the face search": "טוען את OpenCV לחיפוש הפנים",
    "This file is not a photo MaskLight can open.":
      "MaskLight לא יכול לפתוח את הקובץ הזה כתמונה.",
    "This photo is over 40 megapixels. Try a smaller copy.":
      "התמונה גדולה מ־40 מגה־פיקסל. נסו עותק קטן יותר.",
    "This file is not a MaskLight project.":
      "הקובץ הזה אינו פרויקט של MaskLight.",
    "This project has an entry that is too large.":
      "יש בפרויקט הזה רכיב גדול מדי.",
    "The project's manifest is damaged.": "קובץ התיאור של הפרויקט פגום.",
    "This project was saved by a newer version of MaskLight.":
      "הפרויקט נשמר בגרסה חדשה יותר של MaskLight. עדכנו את האפליקציה כדי לפתוח אותו.",
    "The project's photo is missing.": "התמונה של הפרויקט חסרה.",
    "The project's edits do not match the size of its photo.":
      "העריכות בפרויקט לא מתאימות לגודל התמונה שלו.",
    "This is not a MaskLight document.": "זה אינו מסמך של MaskLight.",
  },
  enginePatterns: [
    [
      /^There are no photos in (.+)\.$/,
      (folder) => `אין תמונות בתיקייה ${folder}.`,
    ],
  ],
};

export const MESSAGES: Record<Lang, Messages> = { en, he };

/** An English message from the engine, in the language of these messages when it is known. */
export function fromEngine(messages: Messages, text: string): string {
  const known = messages.engine[text];
  if (known) return known;
  for (const [pattern, write] of messages.enginePatterns) {
    const match = pattern.exec(text);
    if (match) return write(...match.slice(1));
  }
  return text;
}
