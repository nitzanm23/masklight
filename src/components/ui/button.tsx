/**
 * MaskLight: the button, from shadcn/ui, with the editor's variants.
 *
 * Every button in the editor is one of these variants, so a kind of button looks the same
 * wherever it is. A pressed button (aria-pressed) lights up in amber, like the chosen tool.
 * asChild puts the styles on a link instead, through Radix's Slot.
 */

import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The editor's kinds of button. */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center whitespace-nowrap no-underline transition-colors disabled:opacity-38",
  {
    variants: {
      variant: {
        // The main action: Open a photo, and the main button of a dialog.
        default:
          "amber min-h-10 gap-2 rounded-control border-0 px-[18px] font-semibold shadow-[inset_0_1px_0_rgb(255_255_255/0.55),0_8px_24px_-10px_rgb(255_181_71/0.7)]",
        // The other buttons of a dialog.
        outline:
          "min-h-[38px] rounded-control border border-line-strong bg-white/5 px-4 font-[550] hover:bg-white/10",
        // A dialog button that throws something away.
        destructive:
          "min-h-[38px] rounded-control border border-danger/50 bg-white/5 px-4 font-[550] text-danger hover:bg-white/10",
        // The top bar and the view bar.
        bar: "h-[38px] min-w-[38px] gap-[7px] rounded-control border-0 bg-transparent px-[9px] font-[550] text-text hover:enabled:bg-white/9 aria-pressed:bg-light-wash aria-pressed:text-light-soft",
        // Export, the amber button of the top bar.
        barAmber:
          "amber h-[38px] min-w-[38px] gap-[7px] rounded-control border-0 px-[9px] font-[550]",
        // The tool rail.
        tool: "grid size-[46px] place-items-center rounded-[13px] border-0 bg-transparent text-muted transition-[background-color,color] hover:enabled:bg-white/8 hover:enabled:text-text aria-pressed:bg-light-wash aria-pressed:text-light-soft aria-pressed:shadow-[inset_0_0_0_1px_rgb(255_181_71/0.4)] max-wide:size-[42px]",
        // Small actions inside an open region or layer.
        quiet:
          "min-h-8 gap-1.5 rounded-[9px] border-0 bg-transparent px-[9px] text-small text-muted hover:enabled:bg-white/7 hover:enabled:text-text disabled:opacity-35 [&_svg]:size-4",
        // Find faces.
        pill: "h-8 gap-1.5 rounded-full border border-line-strong bg-white/5 ps-[9px] pe-3 text-small font-[550] hover:enabled:border-light/50 hover:enabled:bg-light-wash disabled:opacity-50 [&_svg]:size-[17px]",
        // An icon on its own, such as a layer's eye.
        icon: "grid size-9 place-items-center rounded-[10px] border-0 bg-transparent text-muted hover:bg-white/8 hover:text-text [&_svg]:size-[18px]",
        // A command in a menu.
        menu: "min-h-[38px] justify-start rounded-control border border-transparent bg-transparent px-4 text-start font-[550] hover:bg-white/10",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

/** A button in one of the editor's variants, or with asChild, a link that looks like one. */
export function Button({
  className,
  variant,
  asChild = false,
  type = "button",
  ...props
}: ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      data-slot="button"
      className={cn(buttonVariants({ variant }), className)}
      type={asChild ? undefined : type}
      {...props}
    />
  );
}
