/**
 * MaskLight: the controls the panel's regions and layers share: a labelled slider with its value,
 * segmented buttons, and the block that holds a list.
 */

import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TabsContent } from "@/components/ui/tabs";
import { type ReactNode, useId } from "react";
import type { PanelTab } from "../store";

/**
 * A slider with its label and its value as words. change runs with live true while it moves
 * and once more with live false when it is let go, so a drag is one step to undo.
 */
export function SliderField({
  label,
  low,
  high,
  value,
  text,
  change,
}: {
  label: string;
  low: number;
  high: number;
  value: number;
  text(value: number): string;
  change(value: number, live: boolean): void;
}) {
  const id = useId();
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-y-1.5">
      <span id={id} className="text-small text-muted">
        {label}
      </span>
      <output className="text-small tabular-nums">{text(value)}</output>
      <Slider
        labelledBy={id}
        valueText={text(value)}
        min={low}
        max={high}
        step={1}
        value={[value]}
        onValueChange={([next]) => change(next ?? value, true)}
        onValueCommit={([next]) => change(next ?? value, false)}
      />
    </div>
  );
}

/** Segmented buttons, one of which is on, named by label. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  pick,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  pick(value: T): void;
}) {
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={value}
      // Radix turns the pressed button off when it is pressed again. Here one stays on.
      onValueChange={(next) => {
        if (next) pick(next as T);
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/**
 * One block of the panel, which is also a tab's panel on a phone. Every block shows on a wide
 * screen. On a phone only the open tab's block does.
 */
export function Block({
  tab,
  title,
  action,
  children,
}: {
  tab: PanelTab;
  title: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const titleId = useId();
  // Radix makes a tab's panel a stop for the Tab key. These panels hold buttons of their own,
  // and on a wide screen they are not tabs at all, so they take no stop.
  return (
    <TabsContent
      value={tab}
      forceMount
      aria-labelledby={titleId}
      tabIndex={undefined}
      className="px-3.5 pt-3 pb-1.5 wide:not-first:border-t wide:not-first:border-line data-[state=inactive]:max-wide:hidden"
    >
      <div className="mb-1.5 flex min-h-[34px] items-center justify-between gap-2">
        <h2 id={titleId} className="font-[620]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </TabsContent>
  );
}

/** A line of help in a block. */
export function Hint({
  small = false,
  children,
}: {
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <p
      className={
        small
          ? "px-0.5 pt-0.5 pb-2 text-small text-faint"
          : "px-0.5 pt-0.5 pb-2 text-muted"
      }
    >
      {children}
    </p>
  );
}
