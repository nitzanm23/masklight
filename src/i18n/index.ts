/**
 * MaskLight: the language of the product page and the editor.
 *
 * The product page is in English at / and in Hebrew at /he/, both built from index.html, so a
 * page's language is its <html lang>. The editor is one page for both languages and picks one
 * as it starts (editorLanguage): a ?lang= in its address first (the Hebrew page's links carry
 * ?lang=he), then a language picked before, then the browser's first language.
 *
 * Every pick is kept under one key, shared by the page, the editor, and the small script in the
 * English page's head, so picking Hebrew in the editor also opens the Hebrew page next time.
 * lang.ts holds what the product page needs too, and this file adds the editor's messages.
 */

import type { Lang } from "./lang";
import { MESSAGES, type Messages } from "./messages";

export * from "./lang";
export { fromEngine } from "./messages";
export type { Messages };

let current: Messages = MESSAGES.en;

/** The editor's messages in the language it runs in. */
export const t = (): Messages => current;

/** Switches the messages t() returns. */
export function setMessages(lang: Lang): void {
  current = MESSAGES[lang];
}

/** Sets a page's language and direction, for the editor, which builds itself in either. */
export function applyLanguage(doc: Document, lang: Lang): void {
  doc.documentElement.lang = lang;
  doc.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  setMessages(lang);
}
