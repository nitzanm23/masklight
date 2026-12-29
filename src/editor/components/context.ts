/**
 * MaskLight: how the components reach the editor's store and its snapshot.
 */

import { createContext, useContext, useSyncExternalStore } from "react";
import type { EditorStore, Snapshot } from "../store";

/**
 * The editor's main landmark, where menus open, so that their commands stay inside a landmark
 * like everything else on the page.
 */
export const PortalContext = createContext<HTMLElement | null>(null);

/** The store, provided once by App for every component under it. */
export const EditorContext = createContext<EditorStore | null>(null);

/** The editor's store, for calling its commands. */
export function useStore(): EditorStore {
  const store = useContext(EditorContext);
  if (!store) throw new Error("useStore needs an EditorContext.Provider.");
  return store;
}

/** The latest snapshot. The component renders again whenever the store publishes a new one. */
export function useSnapshot(): Snapshot {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

/** Whether a media query matches, kept up to date as the window changes. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (change) => {
      const list = matchMedia(query);
      list.addEventListener("change", change);
      return () => list.removeEventListener("change", change);
    },
    () => matchMedia(query).matches,
  );
}
