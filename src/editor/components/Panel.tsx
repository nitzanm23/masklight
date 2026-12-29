/**
 * MaskLight: the panel with the regions, the layers, and the effects to add.
 *
 * Beside the photo on a wide screen, with all three blocks. On a phone it is a sheet along the
 * bottom that shows one block at a time, chosen with its tabs. What it shows is always the
 * document in the snapshot.
 */

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import { useId } from "react";
import { t } from "../../i18n";
import {
  AREAS,
  EFFECTS,
  MAX_LAYERS,
  SETTINGS,
  type Layer,
  type MaskDocument,
  type Region,
  amountText,
  featherPercent,
  layerMeta,
  layerUses,
  regionLabel,
} from "../model";
import type { PanelTab } from "../store";
import { useSnapshot, useStore } from "./context";
import { Block, Hint, Segmented, SliderField } from "./controls";
import { Icon } from "./icon";

const size = (r: Region) => `${Math.round(r.width)} × ${Math.round(r.height)}`;

/** A thumbnail of an effect, or an empty square until the thumbnails arrive. */
function Thumb({ src, className }: { src?: string; className: string }) {
  return src ? (
    <img src={src} alt="" className={cn("object-cover", className)} />
  ) : (
    <span className={className} />
  );
}

// --- Regions ---
/** One region: its row, and while it is selected, its shape, soft edge, and removal. */
function RegionItem({ doc, region }: { doc: MaskDocument; region: Region }) {
  const store = useStore();
  const words = t().panel;
  const label = regionLabel(doc, region.id);
  return (
    <AccordionItem value={region.id}>
      <AccordionTrigger>
        <Icon
          name={region.shape}
          className="text-ice group-data-[state=open]/item:text-light"
        />
        <span className="font-[550]">{label}</span>
        <span className="truncate text-small text-muted tabular-nums">
          {size(region)}
        </span>
      </AccordionTrigger>
      <AccordionContent>
        <Segmented
          label={words.shapeOf(label)}
          value={region.shape}
          options={(["ellipse", "rectangle"] as const).map((shape) => ({
            value: shape,
            label: t().shapes[shape],
          }))}
          pick={(shape) => store.regionShape(region.id, shape)}
        />
        <SliderField
          label={words.softEdge}
          low={0}
          high={100}
          value={featherPercent(region)}
          text={(value) => `${value}%`}
          change={(value, live) => store.regionFeather(region.id, value, live)}
        />
        <div className="-mx-1.5 -mb-1 flex flex-wrap gap-1">
          <Button
            variant="quiet"
            className="hover:enabled:text-danger"
            onClick={() => store.removeRegion(region.id)}
          >
            <Icon name="remove" />
            {words.removeRegion}
          </Button>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

/** The regions, with the button that looks for faces. */
function Regions() {
  const store = useStore();
  const { doc, region, findingFaces } = useSnapshot();
  const words = t().panel;
  return (
    <Block
      tab="regions"
      title={words.regions}
      action={
        <Button
          variant="pill"
          aria-keyshortcuts="F"
          disabled={!doc || findingFaces}
          onClick={() => void store.findFaces()}
        >
          <Icon name="face" />
          {findingFaces ? words.findingFaces : words.findFaces}
        </Button>
      }
    >
      {doc && doc.regions.length === 0 ? <Hint>{words.noRegions}</Hint> : null}
      {doc && doc.regions.length > 0 ? (
        <Accordion
          type="single"
          collapsible
          value={region ?? ""}
          onValueChange={(id) => store.selectRegion(id || null)}
        >
          {doc.regions.map((r) => (
            <RegionItem key={r.id} doc={doc} region={r} />
          ))}
        </Accordion>
      ) : null}
    </Block>
  );
}

// --- Layers ---
/** The regions a layer uses, as chips, when it works on some of several regions. */
function Uses({ doc, layer }: { doc: MaskDocument; layer: Layer }) {
  const store = useStore();
  const labelId = useId();
  return (
    <div className="grid gap-2">
      <span id={labelId} className="text-small text-muted">
        {t().panel.uses}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-1.5"
      >
        {doc.regions.map((region) => (
          <Toggle
            key={region.id}
            pressed={layerUses(layer, region.id)}
            onPressedChange={() => store.layerRegion(layer.id, region.id)}
          >
            {regionLabel(doc, region.id)}
          </Toggle>
        ))}
      </div>
    </div>
  );
}

/** One layer: its row with its eye, and while it is open, all its settings. */
function LayerItem({
  doc,
  layer,
  top,
  bottom,
}: {
  doc: MaskDocument;
  layer: Layer;
  top: boolean;
  bottom: boolean;
}) {
  const store = useStore();
  const { thumbnails } = useSnapshot();
  const words = t().panel;
  const setting = SETTINGS[layer.effect];
  const name = t().effects[layer.effect];
  const off = !layer.visible && "opacity-45";
  return (
    <AccordionItem value={layer.id}>
      <AccordionTrigger
        after={
          <Button
            variant="icon"
            aria-pressed={!layer.visible}
            aria-label={
              layer.visible ? words.hideLayer(name) : words.showLayer(name)
            }
            title={layer.visible ? words.hide : words.show}
            onClick={() => store.layerVisible(layer.id, !layer.visible)}
          >
            <Icon name={layer.visible ? "eye" : "hidden"} />
          </Button>
        }
      >
        <Thumb
          src={thumbnails[layer.effect]}
          className={cn(
            "size-[34px] flex-none rounded-[9px] bg-well shadow-[inset_0_0_0_1px_var(--line)]",
            off,
          )}
        />
        <span className={cn("grid min-w-0 flex-1 font-[550]", off)}>
          {name}
          <span className="truncate text-small font-normal text-muted tabular-nums">
            {layerMeta(doc, layer)}
          </span>
        </span>
      </AccordionTrigger>
      <AccordionContent>
        <SliderField
          label={words.amount}
          low={setting.low}
          high={setting.high}
          value={layer.amount}
          text={(value) => amountText(layer.effect, value)}
          change={(value, live) => store.layerAmount(layer.id, value, live)}
        />
        <Segmented
          label={words.where(name)}
          value={layer.area}
          options={AREAS.map((area) => ({
            value: area,
            label: t().areas[area],
            disabled: area !== "everywhere" && doc.regions.length === 0,
          }))}
          pick={(area) => store.layerArea(layer.id, area)}
        />
        {layer.area !== "everywhere" && doc.regions.length > 1 ? (
          <Uses doc={doc} layer={layer} />
        ) : null}
        <div className="-mx-1.5 -mb-1 flex flex-wrap gap-1">
          <Button
            variant="quiet"
            disabled={top}
            onClick={() => store.moveLayer(layer.id, 1)}
          >
            <Icon name="up" />
            {words.moveUp}
          </Button>
          <Button
            variant="quiet"
            disabled={bottom}
            onClick={() => store.moveLayer(layer.id, -1)}
          >
            <Icon name="down" />
            {words.moveDown}
          </Button>
          <Button
            variant="quiet"
            className="hover:enabled:text-danger"
            onClick={() => store.removeLayer(layer.id)}
          >
            <Icon name="remove" />
            {words.remove}
          </Button>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

/** The layers, the top one first. */
function Layers() {
  const store = useStore();
  const { doc, layer } = useSnapshot();
  const words = t().panel;
  // The document draws layers from the first to the last, so the last is shown on top.
  const order = doc ? [...doc.layers].reverse() : [];
  return (
    <Block tab="layers" title={words.layers}>
      {doc && order.length === 0 ? (
        <Hint>
          {doc.regions.length > 0 ? words.noLayersWithRegions : words.noLayers}
        </Hint>
      ) : null}
      {doc && order.length > 0 ? (
        <>
          <Hint small>{words.order}</Hint>
          <Accordion
            type="single"
            collapsible
            value={layer ?? ""}
            onValueChange={(id) => store.selectLayer(id || null)}
          >
            {order.map((l, index) => (
              <LayerItem
                key={l.id}
                doc={doc}
                layer={l}
                top={index === 0}
                bottom={index === order.length - 1}
              />
            ))}
          </Accordion>
        </>
      ) : null}
    </Block>
  );
}

// --- Effects ---
/** The effects to add as a layer, each shown on a corner of the photo. */
function Effects() {
  const store = useStore();
  const { doc, thumbnails } = useSnapshot();
  const full = (doc?.layers.length ?? 0) >= MAX_LAYERS;
  return (
    <Block tab="effects" title={t().panel.addEffect}>
      <div className="grid grid-cols-[repeat(4,minmax(0,76px))] gap-x-2 gap-y-2.5 pb-2 wide:grid-cols-4">
        {EFFECTS.map((effect) => (
          <button
            key={effect}
            type="button"
            className="group/effect grid justify-items-center gap-1.5 border-0 bg-transparent p-0 text-center text-xs leading-tight text-muted hover:enabled:text-text disabled:opacity-40"
            disabled={!doc || full}
            onClick={() => store.addLayer(effect)}
          >
            <Thumb
              src={thumbnails[effect]}
              className="aspect-square w-full rounded-[13px] bg-well shadow-[inset_0_0_0_1px_var(--line)] transition-[translate,box-shadow] duration-160 ease-out-soft group-hover/effect:group-enabled/effect:-translate-y-0.5 group-hover/effect:group-enabled/effect:shadow-[0_0_0_2px_var(--light),0_10px_20px_-8px_rgb(255_181_71/0.6)]"
            />
            <span>{t().effects[effect]}</span>
          </button>
        ))}
      </div>
    </Block>
  );
}

/** The panel, with its tabs for a phone. */
export function Panel() {
  const store = useStore();
  const { doc, tab } = useSnapshot();
  const words = t().panel;
  const count = (name: string, items?: unknown[]) =>
    items ? words.count(name, items.length) : name;
  const tabs: Record<PanelTab, string> = {
    regions: count(words.regions, doc?.regions),
    layers: count(words.layers, doc?.layers),
    effects: words.effects,
  };
  return (
    <aside
      aria-label={words.label}
      className={cn(
        "glass absolute inset-x-(--gap) bottom-(--gap) z-3 flex h-(--sheet) flex-col overflow-hidden rounded-[24px]",
        "wide:start-auto wide:top-[calc(var(--gap)*2+var(--bar))] wide:h-auto wide:w-(--panel) wide:rounded-panel",
        !doc && "max-wide:hidden",
      )}
    >
      <Tabs
        value={tab}
        onValueChange={(next) => store.showTab(next as PanelTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsList
          aria-label={words.tabs}
          className="mx-3 mt-2.5 mb-0.5 wide:hidden"
        >
          {(Object.keys(tabs) as PanelTab[]).map((name) => (
            <TabsTrigger key={name} value={name}>
              {tabs[name]}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className="flex-1 overflow-y-auto overscroll-contain pt-1.5 pb-3 [scrollbar-color:rgb(255_255_255/0.2)_transparent] [scrollbar-width:thin]">
          <Regions />
          <Layers />
          <Effects />
        </div>
      </Tabs>
    </aside>
  );
}
