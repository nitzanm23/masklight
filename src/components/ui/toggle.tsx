/**
 * MaskLight: the toggle, from shadcn/ui, as the chips that pick a layer's regions.
 *
 * A toggle is a button that stays pressed (aria-pressed), and a pressed chip lights up in amber.
 */

import { Toggle as TogglePrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A chip that is pressed or not. */
export function Toggle({
  className,
  ...props
}: ComponentProps<typeof TogglePrimitive.Root>) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(
        "min-h-[30px] rounded-full border border-line-strong bg-transparent px-[11px] text-small text-muted data-[state=on]:border-light/55 data-[state=on]:bg-light-wash data-[state=on]:text-light-soft",
        className,
      )}
      {...props}
    />
  );
}
