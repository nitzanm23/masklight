/**
 * MaskLight: the tabs, from shadcn/ui, as the segmented tabs of the panel on a phone.
 *
 * Radix links each tab to its panel and moves between the tabs with the arrow keys.
 */

import { Tabs as TabsPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The tabs' state: which panel is shown. */
export function Tabs(props: ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" {...props} />;
}

/** The row of tabs. */
export function TabsList({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "grid grid-cols-3 gap-0.5 rounded-xl bg-well p-[3px]",
        className,
      )}
      {...props}
    />
  );
}

/** One tab. */
export function TabsTrigger({
  className,
  ...props
}: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "min-h-[34px] rounded-[9px] border-0 bg-transparent text-small font-[550] text-muted data-[state=active]:bg-white/14 data-[state=active]:text-text",
        className,
      )}
      {...props}
    />
  );
}

/** The panel of one tab. */
export function TabsContent(
  props: ComponentProps<typeof TabsPrimitive.Content>,
) {
  return <TabsPrimitive.Content data-slot="tabs-content" {...props} />;
}
