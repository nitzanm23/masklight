/**
 * MaskLight: the view bar: the zoom, and the before and after view.
 *
 * Under the photo, and in the corner above it on a phone, where only the zoom and Compare fit.
 */

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { t } from "../../i18n";
import { useSnapshot, useStore } from "./context";
import { Icon } from "./icon";

/** The view bar, shown while a photo is open. */
export function ViewBar() {
  const store = useStore();
  const { doc, zoom, comparing } = useSnapshot();
  const chrome = t().chrome;
  const editing = doc !== null;
  const percent = Math.round(zoom.scale * 100);
  // One button, two jobs. While the photo fits the window it offers the actual size (100%), and
  // once zoomed it offers to fit the photo again, so it always does something.
  const fitLabel = zoom.fitted ? chrome.actualSize : chrome.fitWindow;
  const round = "rounded-full max-wide:hidden";
  return (
    <div
      role="toolbar"
      aria-label={chrome.view}
      className={cn(
        "glass absolute end-(--gap) top-[calc(var(--gap)*2+var(--bar))] z-3 flex w-max items-center gap-0.5 rounded-full p-1",
        "wide:start-[calc(var(--gap)*2+var(--rail))] wide:end-[calc(var(--gap)*2+var(--panel))] wide:top-auto wide:bottom-(--gap) wide:mx-auto wide:p-[5px]",
        !editing && "invisible",
      )}
    >
      <Button
        variant="bar"
        className={round}
        aria-label={chrome.zoomOut}
        title={chrome.zoomOut}
        aria-keyshortcuts="-"
        disabled={!editing}
        onClick={() => store.run("zoom-out")}
      >
        <Icon name="minus" />
      </Button>
      <span className="ps-2.5 pe-1.5 text-center text-small text-muted tabular-nums wide:min-w-[74px] wide:px-0">
        {zoom.fitted ? chrome.fitZoom(percent) : `${percent}%`}
      </span>
      <Button
        variant="bar"
        className={round}
        aria-label={chrome.zoomIn}
        title={chrome.zoomIn}
        aria-keyshortcuts="+"
        disabled={!editing}
        onClick={() => store.run("zoom-in")}
      >
        <Icon name="plus" />
      </Button>
      <Button
        variant="bar"
        className={round}
        aria-label={fitLabel}
        title={fitLabel}
        aria-keyshortcuts={zoom.fitted ? "1" : "0"}
        disabled={!editing}
        onClick={() => store.run(zoom.fitted ? "actual-size" : "fit")}
      >
        <Icon name={zoom.fitted ? "actual" : "fit"} />
      </Button>
      <span
        aria-hidden="true"
        className="mx-1.5 h-[22px] w-px bg-line-strong max-wide:hidden"
      />
      <Button
        variant="bar"
        className="rounded-full wide:ps-[11px] wide:pe-[13px]"
        aria-label={chrome.compare}
        aria-pressed={comparing}
        aria-keyshortcuts="C"
        disabled={!editing}
        onClick={() => store.run("compare")}
      >
        <Icon name="compare" />
        <span className="max-wide:hidden">{chrome.compare}</span>
      </Button>
    </div>
  );
}
