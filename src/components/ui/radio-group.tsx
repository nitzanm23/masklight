/**
 * MaskLight: the radio group, from shadcn/ui, as the cards of a dialog's choices.
 *
 * Each choice is a card with a label and a note. Radix moves between them with the arrow keys,
 * and a chosen card lights up in amber.
 */

import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The group of choices, one of which is chosen. */
export function RadioGroup({
  className,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("grid gap-1.5", className)}
      {...props}
    />
  );
}

/** One choice: a round button with its label and note beside it, the whole card clickable. */
export function RadioGroupItem({
  className,
  label,
  note,
  ...props
}: ComponentProps<typeof RadioGroupPrimitive.Item> & {
  label: ReactNode;
  note?: ReactNode;
}) {
  return (
    <label
      className={cn(
        "grid cursor-pointer grid-cols-[auto_1fr] gap-x-2.5 rounded-[13px] border border-line px-3 py-2.5 has-data-[state=checked]:border-light/55 has-data-[state=checked]:bg-light-wash has-disabled:cursor-default has-disabled:opacity-45",
        className,
      )}
    >
      <RadioGroupPrimitive.Item
        data-slot="radio-group-item"
        className="row-span-2 mt-[3px] grid size-4 place-items-center rounded-full border border-line-strong bg-white/5 data-[state=checked]:border-light"
        {...props}
      >
        <RadioGroupPrimitive.Indicator className="size-2 rounded-full bg-light" />
      </RadioGroupPrimitive.Item>
      <span className="font-[550]">{label}</span>
      {note ? <span className="text-small text-muted">{note}</span> : null}
    </label>
  );
}
