/**
 * MaskLight: the accordion, from shadcn/ui, as the lists of regions and layers.
 *
 * One item is open at a time: the selected region or layer. Its row is the trigger, and its
 * controls are the content. Radix tells screen readers which row is open and moves between the
 * rows with the arrow keys.
 */

import { Accordion as AccordionPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The list, with at most one item open. */
export function Accordion({
  className,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Root>) {
  return (
    <AccordionPrimitive.Root
      data-slot="accordion"
      className={cn("grid gap-1 pb-1.5", className)}
      {...props}
    />
  );
}

/** One region or layer, framed while it is open. */
export function AccordionItem({
  className,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn(
        "group/item rounded-item border border-transparent data-[state=open]:border-line data-[state=open]:bg-white/4.5",
        className,
      )}
      {...props}
    />
  );
}

/** The item's row, which opens and closes it, with any buttons that sit beside it after it. */
export function AccordionTrigger({
  className,
  children,
  after,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Trigger> & { after?: ReactNode }) {
  return (
    <AccordionPrimitive.Header
      className={cn("flex items-center gap-0.5", after ? "pe-1" : null)}
    >
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={cn(
          "flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-item border-0 bg-transparent px-2.5 py-1.5 text-start hover:bg-white/5",
          className,
        )}
        {...props}
      >
        {children}
      </AccordionPrimitive.Trigger>
      {after}
    </AccordionPrimitive.Header>
  );
}

/** The item's controls, shown while it is open. */
export function AccordionContent({
  className,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Content>) {
  return (
    <AccordionPrimitive.Content
      data-slot="accordion-content"
      className={cn("grid gap-3.5 px-3 pt-1 pb-3", className)}
      {...props}
    />
  );
}
