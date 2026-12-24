/**
 * MaskLight: the Hebrew text of the product page.
 *
 * One entry for every data-i18n and data-i18n-attr key in index.html. scripts/hebrew-page.ts
 * puts these into a copy of the page at build time, which becomes /he/. Values may hold inline
 * HTML where the English element does. Links into the editor carry ?lang=he, so the editor
 * opens in Hebrew too. A test fails if a key is missing here or no longer used by the page.
 */

export const PAGE_HE: Record<string, string> = {
  // --- Head ---
  "meta.title": "MaskLight | עורך תמונות למחשב, לפנים ולאזורים בתמונה",
  "meta.description":
    "MaskLight הוא עורך תמונות שמוצא את הפנים, מצייר אזור רך סביב כל פרצוף, ומערים שכבות של טשטוש, פיקסול וגוונים בתוך האזורים או מחוצה להם. ל־macOS, ל־Windows ולדפדפן.",
  "meta.ogDescription":
    "מוצא את הפנים, מצייר אזור רך סביב כל פרצוף, ומערים אפקטים בתוך האזורים או מחוצה להם. ל־macOS, ל־Windows ולדפדפן, עם מנוע Python אחד.",
  "meta.imageAlt":
    "העורך של MaskLight במחשב נייד ובטלפון: דיוקן עם אליפסה רכה סביב הפנים והרקע מפוקסל",
  "meta.url": "https://nitzanm23.github.io/masklight/he/",
  "meta.locale": "he_IL",
  "meta.localeAlternate": "en_US",

  // --- Header ---
  skip: "דילוג לתוכן",
  menu: "תפריט",
  "nav.home": "דף הבית של MaskLight",
  "nav.label": "ניווט בעמוד",
  "nav.how": "איך זה עובד",
  "nav.editor": "העורך",
  "nav.download": "הורדה",
  "nav.source": "קוד המקור",
  "switch.href": "../",
  "switch.lang": "en",
  "switch.text": "English",
  "app.href": "../app/?lang=he",
  "app.open": "לעורך בדפדפן",

  // --- Hero ---
  "hero.title": "עורך תמונות שיודע איפה הפנים.",
  "hero.lead":
    "MaskLight מוצא את הפנים בתמונה ומצייר אזור רך סביב כל פרצוף. אחר כך מערימים אפקטים בתוך האזורים או סביבם: טשטוש, פיקסול, שחור־לבן ועוד חמישה.",
  "hero.download": "להורדת MaskLight",
  "hero.note":
    "בחינם ל־macOS ול־Windows. אותו עורך רץ גם בדפדפן, בלי להעלות שום דבר.",
  "hero.photoAlt":
    "דיוקן של אסטרונאוטית שנערך ב־MaskLight: הפנים חדות ובצבע, וכל השאר מטושטש ובשחור־לבן",
  "hero.compare": "לפני ואחרי: גררו כדי לראות את התמונה המקורית",
  "hero.original": "מקור",
  "hero.face": "פנים 1",
  "hero.layers": "שכבות",
  "hero.contrast": "ניגודיות",
  "hero.mono": "שחור־לבן",
  "hero.blur": "טשטוש",
  "hero.inside": "בפנים",
  "hero.outside": "בחוץ",
  "hero.caption":
    "פרצוף אחד ש־OpenCV מצא, ושלוש שכבות: טשטוש ושחור־לבן מחוץ לפנים, ויותר ניגודיות בתוכן.",

  // --- How it works ---
  "how.title": "איך זה עובד",
  "how.open": "פותחים תמונה",
  "how.openText":
    "ארבעה מסווגי Haar של OpenCV מחפשים פנים, מבני אדם ועד חתולים וכלבים. כל פנים הופכות לאזור אליפטי עם קצה רך.",
  "how.shape": "מעצבים את האזורים",
  "how.shapeText":
    "מזיזים ומשנים את הגודל, עוברים בין אליפסה למלבן, וקובעים עד כמה הקצה הרך מתפרש. אפשר גם לצייר אזורים ידנית.",
  "how.stack": "מערימים שכבות",
  "how.stackText":
    "כל שכבה היא אפקט אחד בעוצמה אחת, שפועל מחוץ לאזורים, בתוכם או בכל התמונה. השכבות מצוירות מלמטה למעלה.",

  // --- The editor ---
  "editor.title": "העורך",
  "editor.lead":
    "התמונה ממלאת את החלון, והפקדים צפים על זכוכית שנצבעת בצבעים של התמונה עצמה. ההשוואה מציגה את המקור מתחת לקו של אור.",
  "editor.shotAlt":
    "העורך של MaskLight: דיוקן עם אזור הפנים שלו, לוח השכבות עם שכבת פיקסול, ושמונת האפקטים שאפשר להוסיף",

  // --- One engine ---
  "engine.title": "מנוע Python אחד בשלושה מקומות",
  "engine.lead":
    "האפקטים, המסכות, חיפוש הפנים וקובצי הפרויקט הם חבילת Python אחת, שנכתבה עם מערכי NumPy. כל מקום שבו MaskLight רץ קורא לאותו קוד, ולכן הפיקסלים תמיד זהים.",
  "engine.desktop": "אפליקציה למחשב",
  "engine.desktopText":
    "חלון pywebview סביב העורך, עם Python שרץ במחשב שלכם. פותחת ושומרת קבצים במקומם, ועורכת תיקיות שלמות.",
  "engine.web": "בדפדפן",
  "engine.webText":
    "אותו עורך, עם Python שקומפל ל־WebAssembly על ידי Pyodide ורץ ב־Web Worker. התמונה נשארת בלשונית הדפדפן.",
  "engine.cli": "שורת הפקודה",
  "engine.cliText":
    "החבילה לבדה, לסקריפטים. חיפוש פנים, ייצוא פרויקט, או החלת השכבות של פרויקט אחד על תיקייה שלמה.",

  // --- Details ---
  "details.title": "פרטים",
  "details.original": "המקור נשאר כמו שהיה",
  "details.originalText":
    "פרויקט \u200e.masklight הוא קובץ ZIP עם התמונה המקורית שלא נגעו בה ועם העריכות כ־JSON. אפשר לפתוח אותו מאוחר יותר ולשנות כל דבר.",
  "details.export": "ייצוא בגודל מלא",
  "details.exportText":
    "העריכה נעשית על עותק בגודל 1280 פיקסלים, כך שהסליידרים מגיבים מיד. הייצוא מצייר את אותן שכבות על התמונה המלאה, כ־PNG, JPEG או WebP.",
  "details.folder": "תיקייה שלמה בבת אחת",
  "details.folderText":
    "האפליקציה למחשב מחילה את השכבות של תמונה אחת על תיקייה שלמה, ומוצאת את הפנים בכל תמונה או שומרת על האזורים שלכם.",
  "details.undo": "ביטול לכל דבר",
  "details.undoText":
    "כל שינוי הוא צעד שאפשר לבטל או לבצע מחדש, וגרירה שלמה של סליידר היא צעד אחד.",

  // --- Download ---
  "download.title": "הורדה",
  "download.lead":
    "גרסה 1.1. תוכניות ההתקנה עוד לא חתומות בתעודת מפתחים בתשלום, ולכן המחשב ישאל פעם אחת לפני ההפעלה הראשונה.",
  "download.macRequires": "macOS 14 Sonoma ואילך",
  "download.appleSilicon": "Apple silicon (M1 ואילך)",
  "download.mac1":
    "פותחים את קובץ ה־\u200e.dmg וגוררים את MaskLight לתיקיית Applications.",
  "download.mac2":
    "פותחים את MaskLight.\u200f macOS יודיע שהוא לא יכול לבדוק את האפליקציה, וסוגרים את ההודעה (Done).",
  "download.mac3":
    "בהגדרות המערכת פותחים את „פרטיות ואבטחה” (Privacy &amp; Security), גוללים למטה ולוחצים על „פתיחה בכל זאת” (Open Anyway) ליד MaskLight.",
  "download.winRequires": "Windows 10 או 11, 64 סיביות",
  "download.installer": "להורדת תוכנית ההתקנה",
  "download.win1": "מריצים את MaskLight-Windows-Setup.exe.",
  "download.win2":
    "אם מופיע Microsoft Defender SmartScreen, לוחצים על „מידע נוסף” (More info) ובוחרים להפעיל בכל זאת (Run anyway).",
  "download.win3": "מסיימים את ההתקנה ופותחים את MaskLight מתפריט התחל.",
  "download.more":
    'כל הגרסאות, עם השינויים בכל אחת, נמצאות ב<a href="https://github.com/nitzanm23/masklight/releases">דף הגרסאות</a>. לעורך <a href="../app/?lang=he">בדפדפן</a> לא צריך להתקין כלום.',

  // --- Footer ---
  "footer.kind": "אפליקציה למחשב ולדפדפן · הדגמה לתיק עבודות",
  "footer.built": "MaskLight. נבנה על ידי",
};
