/**
 * MaskLight: the toggle group, from shadcn/ui, as the segmented buttons of the panel.
 *
 * One of its buttons is on at a time, such as a region's shape. Radix moves between them with
 * the arrow keys and tells screen readers which one is on.
 */

import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The row of segmented buttons, named by its aria-label. */
export function ToggleGroup({
  className,
  ...props
}: ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      className={cn(
        "grid auto-cols-fr grid-flow-col gap-0.5 rounded-[11px] bg-well p-[3px]",
        className,
      )}
      {...props}
    />
  );
}

/** One segmented button. */
export function ToggleGroupItem({
  className,
  ...props
}: ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(
        "min-h-8 rounded-lg border-0 bg-transparent px-2 text-small font-[550] text-muted hover:enabled:text-text disabled:opacity-40 data-[state=on]:bg-white/14 data-[state=on]:text-text data-[state=on]:shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]",
        className,
      )}
      {...props}
    />
  );
}
