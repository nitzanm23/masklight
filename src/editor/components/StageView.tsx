/**
 * MaskLight: the place on the page where the stage draws the photo and its regions.
 *
 * The stage (stage.ts) builds and draws its own elements, with pointer math React has no part
 * in, so this component only lends it a place. The store tells the stage what to show.
 */

import { useEffect, useRef } from "react";
import { useStore } from "./context";

/** Puts the stage's element on the page, once. */
export function StageView() {
  const store = useStore();
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = store.stage.element;
    host.current?.append(element);
    return () => element.remove();
  }, [store]);
  return <div ref={host} className="contents" />;
}
