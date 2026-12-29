/**
 * MaskLight: the short message at the bottom of the window.
 *
 * One message at a time, read out by screen readers through its live region. While a photo is
 * open, a loading message from the engine shows here too. An error is tinted red.
 */

import { cn } from "@/lib/utils";
import { useState } from "react";
import { fromEngine, t } from "../../i18n";
import { useSnapshot } from "./context";

/** The message line. It stays on the page, empty and out of sight, so its live region works. */
export function StatusLine() {
  const { message, loading, doc } = useSnapshot();
  const text =
    doc && loading ? `${fromEngine(t(), loading)}.` : (message?.text ?? "");
  const tone = doc && loading ? "info" : (message?.tone ?? "info");
  // A message that ends fades out with its words still in it.
  const [last, setLast] = useState({ text, tone });
  if (text && (text !== last.text || tone !== last.tone))
    setLast({ text, tone });
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none absolute inset-x-(--gap) bottom-[calc(var(--sheet)+var(--gap)*2)] z-4 mx-auto w-max max-w-[calc(100%-var(--gap)*2)] translate-y-2 rounded-[14px] border border-line bg-[rgb(20_24_34/0.86)] px-4 py-2.5 opacity-0 shadow-[inset_0_1px_0_var(--rim),var(--shadow)] backdrop-blur-[28px] backdrop-saturate-[1.75] transition-[opacity,translate] duration-200 ease-out-soft",
        "wide:start-[calc(var(--gap)*2+var(--rail))] wide:end-[calc(var(--gap)*2+var(--panel))] wide:bottom-[calc(var(--gap)*2+52px)] wide:max-w-[min(560px,calc(100%-var(--panel)-var(--rail)-var(--gap)*6))]",
        text && "translate-y-0 opacity-100",
        last.tone === "error" && "border-danger/45 text-[#ffd2cb]",
      )}
    >
      <span aria-hidden={!text}>{text || last.text}</span>
    </div>
  );
}
