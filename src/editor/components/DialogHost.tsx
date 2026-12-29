/**
 * MaskLight: the dialog the store asks its questions in.
 *
 * The store describes a question (EditorStore.ask) and this shows it, then hands back the
 * button that closed it. A question with choices answers "action:choice", such as
 * "export:webp". Escape answers null.
 */

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useRef, useState } from "react";
import type { DialogAction, DialogRequest } from "../store";
import { useSnapshot, useStore } from "./context";
import { About, ShortcutList } from "./Help";

/**
 * The button that has focus when a dialog opens: its main action, or the first that does not
 * destroy anything, so Enter never discards edits by accident.
 */
function focusOn(actions: DialogAction[]): DialogAction | undefined {
  return (
    actions.find((action) => action.tone === "primary") ??
    actions.find((action) => action.tone !== "danger")
  );
}

/** One question, with its own chosen choice. */
function Question({ request }: { request: DialogRequest }) {
  const store = useStore();
  const { versions } = useSnapshot();
  const [choice, setChoice] = useState(request.chosen ?? "");
  const first = focusOn(request.actions);
  const focusRef = useRef<HTMLButtonElement>(null);
  return (
    <DialogContent
      // Without a sentence under the title, there is nothing to describe the dialog with.
      {...(request.text ? {} : { "aria-describedby": undefined })}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        focusRef.current?.focus();
      }}
      // Like the browser's own modal dialogs, a click beside it does not close it.
      onPointerDownOutside={(event) => event.preventDefault()}
    >
      <DialogTitle>{request.title}</DialogTitle>
      {request.text ? (
        <DialogDescription>{request.text}</DialogDescription>
      ) : null}
      {request.body === "shortcuts" ? (
        <ShortcutList mac={store.options.mac} />
      ) : null}
      {request.body === "about" ? <About versions={versions} /> : null}
      {request.choices ? (
        <RadioGroup
          aria-label={request.title}
          value={choice}
          onValueChange={setChoice}
        >
          {request.choices.map((option) => (
            <RadioGroupItem
              key={option.value}
              value={option.value}
              label={option.label}
              note={option.note}
              disabled={option.disabled}
            />
          ))}
        </RadioGroup>
      ) : null}
      <DialogFooter>
        {request.actions.map((action) => (
          <Button
            key={action.value}
            variant={
              action.tone === "primary"
                ? "default"
                : action.tone === "danger"
                  ? "destructive"
                  : "outline"
            }
            className={action.tone === "primary" ? "min-h-[38px] px-4" : ""}
            // The dialog opens with the focus here, as described above.
            ref={action === first ? focusRef : undefined}
            onClick={() =>
              store.settle(
                request.choices ? `${action.value}:${choice}` : action.value,
              )
            }
          >
            {action.label}
          </Button>
        ))}
      </DialogFooter>
    </DialogContent>
  );
}

/** The open question, if any. */
export function DialogHost() {
  const store = useStore();
  const { dialog } = useSnapshot();
  return (
    <Dialog
      open={dialog !== null}
      onOpenChange={(open) => {
        if (!open) store.settle(null);
      }}
    >
      {dialog ? <Question key={dialog.id} request={dialog} /> : null}
    </Dialog>
  );
}
