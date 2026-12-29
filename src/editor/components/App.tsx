/**
 * MaskLight: the editor's window.
 *
 * The photo fills the window and the controls float over it on glass. Behind everything a
 * blurred copy of the preview glows in the photo's own colors, and the glass picks those colors
 * up. The window also listens for the keyboard shortcuts and for files dropped on it.
 */

import { cn } from "@/lib/utils";
import { Direction } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { t } from "../../i18n";
import type { EditorStore } from "../store";
import { EditorContext, PortalContext, useSnapshot, useStore } from "./context";
import { DialogHost } from "./DialogHost";
import { Panel } from "./Panel";
import { StageView } from "./StageView";
import { StatusLine } from "./StatusLine";
import { ToolRail } from "./ToolRail";
import { TopBar } from "./TopBar";
import { ViewBar } from "./ViewBar";
import { Welcome } from "./Welcome";

/** The keyboard shortcuts, dropped files, and the warning before leaving with unsaved edits. */
function useWindowEvents(store: EditorStore): void {
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => store.keydown(event);
    const dragover = (event: DragEvent) => {
      event.preventDefault();
      store.setDropping(true);
    };
    const dragleave = (event: DragEvent) => {
      if (!event.relatedTarget) store.setDropping(false);
    };
    const drop = (event: DragEvent) => {
      event.preventDefault();
      store.drop(event.dataTransfer?.files[0]);
    };
    const beforeunload = (event: BeforeUnloadEvent) => {
      if (
        store.options.engine.kind === "browser" &&
        store.getSnapshot().unsaved
      )
        event.preventDefault();
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("dragover", dragover);
    window.addEventListener("dragleave", dragleave);
    window.addEventListener("drop", drop);
    window.addEventListener("beforeunload", beforeunload);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("dragover", dragover);
      window.removeEventListener("dragleave", dragleave);
      window.removeEventListener("drop", drop);
      window.removeEventListener("beforeunload", beforeunload);
    };
  }, [store]);
}

/** The browser's file picker, which Open uses where the app has no file dialog of its own. */
function FileInput() {
  const store = useStore();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    store.setFilePicker(() => input.current?.click());
  }, [store]);
  return (
    <input
      ref={input}
      type="file"
      accept="image/png,image/jpeg,image/webp,.masklight"
      hidden
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void store.openFile(file);
      }}
    />
  );
}

/** The window and everything in it. */
function Window() {
  const store = useStore();
  const { state, lang, working, dropping } = useSnapshot();
  const [main, setMain] = useState<HTMLElement | null>(null);
  useWindowEvents(store);
  return (
    <Direction.Provider dir={lang === "he" ? "rtl" : "ltr"}>
      <PortalContext value={main}>
        <div
          className={cn(
            "app fixed inset-0 overflow-hidden bg-ink [--bar:52px] [--gap:8px] [--panel:336px] [--rail:60px] [--sheet:min(44vh,400px)] wide:[--bar:56px] wide:[--gap:12px]",
            "bg-[radial-gradient(60%_50%_at_30%_20%,rgb(255_181_71/0.1),transparent_70%),radial-gradient(50%_60%_at_80%_80%,rgb(159_180_255/0.1),transparent_70%)]",
            working && "working",
          )}
          data-state={state}
          data-engine={store.options.engine.kind}
        >
          <TopBar />
          <ToolRail />
          {/* The view bar and the message line belong to the photo, so they share its landmark. */}
          <main ref={setMain} className="stage" id="stage">
            <StageView />
            {state === "editing" ? null : <Welcome />}
            <ViewBar />
            <StatusLine />
          </main>
          <Panel />
          <FileInput />
          {dropping ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-(--gap) z-5 grid place-items-center rounded-panel border-2 border-dashed border-light bg-[rgb(11_13_18/0.6)] text-title font-semibold text-light-soft"
            >
              {t().editor.dropToOpen}
            </div>
          ) : null}
          <DialogHost />
        </div>
      </PortalContext>
    </Direction.Provider>
  );
}

/** The editor, given its store. */
export function App({ store }: { store: EditorStore }) {
  return (
    <EditorContext value={store}>
      <Window />
    </EditorContext>
  );
}
