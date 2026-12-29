/**
 * MaskLight: the dropdown menu, from shadcn/ui, on the editor's glass.
 *
 * Radix opens it from its button, moves through its commands with the arrow keys and typing,
 * closes it with Escape, and returns the focus to the button.
 */

import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The menu's state: open or closed. */
export function DropdownMenu(
  props: ComponentProps<typeof DropdownMenuPrimitive.Root>,
) {
  return <DropdownMenuPrimitive.Root data-slot="dropdown-menu" {...props} />;
}

/** The button that opens the menu. */
export function DropdownMenuTrigger(
  props: ComponentProps<typeof DropdownMenuPrimitive.Trigger>,
) {
  return (
    <DropdownMenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      {...props}
    />
  );
}

/** The menu's pane, under its button and inside the window, put on the page in container. */
export function DropdownMenuContent({
  className,
  sideOffset = 8,
  collisionPadding = 8,
  container,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Content> & {
  container?: HTMLElement | null;
}) {
  return (
    <DropdownMenuPrimitive.Portal container={container}>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          "glass z-50 grid w-[min(300px,calc(100vw-32px))] gap-1 rounded-[20px] p-2 text-text outline-none",
          className,
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
}

/** The menu's heading, for screen readers and as a label above the commands. */
export function DropdownMenuLabel({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Label>) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      className={cn("px-4 pt-2 pb-1 text-small text-muted", className)}
      {...props}
    />
  );
}

/** One command in the menu. */
export function DropdownMenuItem({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuPrimitive.Item>) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        "flex min-h-[38px] cursor-pointer items-center rounded-control px-4 font-[550] select-none data-highlighted:bg-white/10 data-disabled:opacity-40",
        className,
      )}
      {...props}
    />
  );
}
