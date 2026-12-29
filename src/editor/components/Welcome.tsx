/**
 * MaskLight: the welcome card, shown until a photo is open.
 *
 * An open button, a note about dropping files, the four samples, and a line saying where the
 * photo stays. The web app adds a way back to the product page and the credit lines. While
 * Python loads, or if it fails to start, a line under the samples says so.
 */

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fromEngine, t } from "../../i18n";
import { useSnapshot, useStore } from "./context";
import { Credit } from "./Credit";
import { Icon } from "./icon";

/** The welcome card. */
export function Welcome() {
  const store = useStore();
  const { state, failure, loading, lang } = useSnapshot();
  const { base, samples, sites, engine } = store.options;
  const browser = engine.kind === "browser";
  const waiting = state === "starting" || state === "failed";
  const words = t().welcome;
  const note =
    failure !== null
      ? t().editor.pythonFailed(failure)
      : loading
        ? `${fromEngine(t(), loading)}.`
        : null;
  return (
    <section
      aria-labelledby="welcome-title"
      className={cn(
        "glass absolute inset-x-(--gap) top-[calc(var(--gap)*2+var(--bar))] bottom-(--gap) grid content-start gap-3.5 overflow-y-auto rounded-[24px] px-[18px] py-[22px]",
        "wide:inset-x-auto wide:start-[calc(50%-(var(--panel)-var(--rail))/2)] wide:top-1/2 wide:bottom-auto wide:w-[min(540px,calc(100%-var(--panel)-var(--rail)-var(--gap)*6))] wide:-translate-1/2 wide:overflow-visible wide:rounded-[28px] wide:p-[30px] wide:rtl:translate-x-1/2",
      )}
    >
      <h2
        id="welcome-title"
        className="text-title leading-tight font-semibold tracking-[-0.02em]"
      >
        {words.title}
      </h2>
      <p className="max-w-[60ch] text-muted">{words.text}</p>
      <div className="mt-1 mb-2 flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
        <Button disabled={waiting} onClick={() => void store.choose()}>
          <Icon name="open" />
          {words.open}
        </Button>
        <span className="text-small text-faint">{words.drop}</span>
      </div>
      <p className="mt-1 text-small text-muted">{words.samples}</p>
      <div className="grid grid-cols-4 gap-2.5">
        {samples.map((sample) => {
          const name = t().samples[sample.id] ?? sample.label;
          return (
            <button
              key={sample.id}
              type="button"
              className="group/sample grid gap-1.5 border-0 bg-transparent p-0 text-small text-muted hover:enabled:text-text disabled:opacity-40"
              disabled={waiting}
              aria-label={words.sample(name)}
              onClick={() => void store.openSample(sample)}
            >
              <img
                src={`${base}samples/${sample.id}-thumb.webp`}
                alt=""
                width={107}
                height={160}
                loading="lazy"
                className="aspect-[2/3] h-auto w-full rounded-xl object-cover shadow-[inset_0_0_0_1px_var(--line)] transition-[translate] duration-160 ease-out-soft group-hover/sample:group-enabled/sample:-translate-y-[3px]"
              />
              <span>{name}</span>
            </button>
          );
        })}
      </div>
      {note ? (
        <p
          role="status"
          className={failure !== null ? "text-danger" : "text-light-soft"}
        >
          {note}
        </p>
      ) : null}
      <p className="border-t border-line pt-3 text-small text-muted">
        {browser ? words.whereBrowser : words.whereDesktop}
        {browser ? (
          <a className="text-light-soft" href={`${sites[lang]}#download`}>
            {words.getDesktop}
          </a>
        ) : null}
      </p>
      {browser ? <Credit /> : null}
    </section>
  );
}
