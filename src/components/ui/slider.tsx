/**
 * MaskLight: the slider, from shadcn/ui, filled with light up to its thumb.
 *
 * Radix moves it with the pointer and the arrow keys, and starts it on the right in a right to
 * left page. The thumb is the element screen readers reach, so it carries the label and the
 * value as words.
 */

import { Slider as SliderPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** A slider with one thumb, named by labelledBy and read out as valueText. */
export function Slider({
  className,
  labelledBy,
  valueText,
  ...props
}: ComponentProps<typeof SliderPrimitive.Root> & {
  labelledBy: string;
  valueText: string;
}) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn(
        "relative col-span-full flex h-[22px] w-full cursor-pointer touch-none items-center select-none",
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className="relative h-1 grow overflow-hidden rounded-full bg-white/16"
      >
        <SliderPrimitive.Range
          data-slot="slider-range"
          className="absolute h-full bg-light"
        />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        data-slot="slider-thumb"
        aria-labelledby={labelledBy}
        aria-valuetext={valueText}
        className="block size-[18px] rounded-full bg-white shadow-[0_0_0_4px_rgb(255_181_71/0.35),0_2px_6px_rgb(0_0_0/0.4)] focus-visible:outline-offset-4"
      />
    </SliderPrimitive.Root>
  );
}
