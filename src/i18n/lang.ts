/**
 * MaskLight: the language machinery the product page and the editor share.
 *
 * Kept apart from the editor's messages, so the product page's script carries none of them.
 */

export type Lang = "en" | "he";

/** Where the language picked in the header or the editor is kept. */
export const LANG_KEY = "masklight:lang:v1";

/** Whether a value is one of the two languages. */
export const isLang = (value: unknown): value is Lang =>
  value === "en" || value === "he";

/** The language a page is written in, read from its <html lang>. */
export const pageLang = (doc: Document): Lang =>
  doc.documentElement.lang === "he" ? "he" : "en";

/** Hebrew for a browser whose first language is Hebrew ("he", or the old code "iw"). */
export const browserLang = (languages: readonly string[]): Lang =>
  /^(he|iw)\b/i.test(languages[0] ?? "") ? "he" : "en";

/** The language the editor opens in: the address, then the last pick, then the browser. */
export function editorLanguage(
  search: string,
  storage: Pick<Storage, "getItem"> | null,
  languages: readonly string[],
): Lang {
  const asked = new URLSearchParams(search).get("lang");
  if (isLang(asked)) return asked;
  let picked: string | null = null;
  try {
    picked = storage?.getItem(LANG_KEY) ?? null;
  } catch {
    // Blocked storage: fall through to the browser's language.
  }
  return isLang(picked) ? picked : browserLang(languages);
}

/** Stores a picked language. Fails quietly where storage is blocked. */
export function rememberLanguage(
  storage: Pick<Storage, "setItem"> | null,
  lang: Lang,
): void {
  try {
    storage?.setItem(LANG_KEY, lang);
  } catch {
    // Blocked: the pick lasts until the page closes.
  }
}

/** The browser's localStorage, or null where reading it throws (storage blocked). */
export function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Remembers the language of any language link the visitor follows. */
export function rememberLanguagePicks(
  doc: Document,
  storage: Pick<Storage, "setItem"> | null,
): void {
  doc.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(
      "a[data-lang]",
    );
    const lang = link?.dataset.lang;
    if (isLang(lang)) rememberLanguage(storage, lang);
  });
}
