/**
 * MaskLight: the modal dialog, from shadcn/ui, on the editor's glass.
 *
 * Radix keeps the focus inside the dialog, closes it with Escape, gives it its title and
 * description, and returns the focus to where it was when it closes.
 */

import { Dialog as DialogPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The dialog's state: open or closed, and what happens when it closes. */
export function Dialog(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

/** A button that closes the dialog. */
export function DialogClose(
  props: ComponentProps<typeof DialogPrimitive.Close>,
) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

/** The dialog's pane, over a dimmed and blurred editor. */
export function DialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        data-slot="dialog-overlay"
        className="fixed inset-0 z-50 bg-[rgb(5_6_10/0.55)] backdrop-blur-[3px]"
      />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        className={cn(
          "glass fixed top-1/2 left-1/2 z-50 grid w-[min(440px,calc(100%-32px))] -translate-1/2 gap-3.5 rounded-[24px] p-6 text-text outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** The dialog's title, which also names it for screen readers. */
export function DialogTitle({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-[1.125rem] font-[620]", className)}
      {...props}
    />
  );
}

/** The sentence under the title, read out after it. */
export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted", className)}
      {...props}
    />
  );
}

/** The row of buttons at the bottom of a dialog. */
export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("mt-1 flex justify-end gap-2", className)}
      {...props}
    />
  );
}
