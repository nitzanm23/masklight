/**
 * MaskLight: the two credit lines every NM Dev page ends with.
 *
 * "Desktop and web app · Portfolio demonstration", then
 * "© <year> MaskLight. Built by </> NM Dev.", the same words and mark as the product page's footer.
 * The web app shows them on its welcome card, and both apps show them in About.
 */

import { cn } from "@/lib/utils";
import { t } from "../../i18n";

/** The </> mark of NM Dev, drawn like the footer's. */
function Mark() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="inline size-[1em] fill-none stroke-current stroke-[2.2] align-[-0.15em] [stroke-linecap:round] [stroke-linejoin:round]"
    >
      <path d="m18 16 4-4-4-4" />
      <path d="m6 8-4 4 4 4" />
      <path d="m14.5 4-5 16" />
    </svg>
  );
}

/** The credit lines, in a footer. */
export function Credit({
  className,
  year = new Date().getFullYear(),
}: {
  className?: string;
  year?: number;
}) {
  return (
    <footer className={cn("grid gap-0.5 text-xs text-faint", className)}>
      <p>{t().credit.kind}</p>
      <p>
        {t().credit.built(year)}
        <a
          className="text-muted no-underline hover:text-text"
          href="https://nm-dev.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          <Mark />
          {"\u00a0NM Dev."}
        </a>
      </p>
    </footer>
  );
}
