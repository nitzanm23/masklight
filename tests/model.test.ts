/**
 * MaskLight: document and history tests.
 *
 * The document changes the editor makes: ids, regions, layers, and their descriptions.
 */

import { describe, expect, it } from "vitest";
import { History } from "../src/editor/history";
import {
  type MaskDocument,
  type Region,
  addLayer,
  addRegions,
  amountText,
  describeLayer,
  emptyDocument,
  featherFromPercent,
  featherPercent,
  moveLayer,
  nextId,
  nextRegionNumber,
  regionLabel,
  removeRegion,
  toggleLayerRegion,
} from "../src/editor/model";

const region = (id: string, extra: Partial<Region> = {}): Region => ({
  id,
  shape: "ellipse",
  x: 10,
  y: 10,
  width: 100,
  height: 60,
  feather: 6,
  ...extra,
});

const withRegions = (...ids: string[]): MaskDocument =>
  addRegions(
    emptyDocument(400, 300),
    ids.map((id) => region(id)),
  );

describe("ids", () => {
  it("continue after the highest number, and skip ids from elsewhere", () => {
    expect(nextId("r", [{ id: "r1" }, { id: "r7" }, { id: "face" }])).toBe(
      "r8",
    );
    expect(nextId("l", [])).toBe("l1");
    expect(nextRegionNumber(withRegions("r2", "r4"))).toBe(5);
  });

  it("label regions by their number", () => {
    const doc = withRegions("r3", "custom");
    expect(regionLabel(doc, "r3")).toBe("Region 3");
    expect(regionLabel(doc, "custom")).toBe("Region 2");
  });
});

describe("layers", () => {
  it("start with the effect's amount, outside when there are regions", () => {
    expect(addLayer(emptyDocument(10, 10), "blur").layers[0]).toEqual({
      id: "l1",
      effect: "blur",
      amount: 16,
      area: "everywhere",
      regions: null,
      visible: true,
    });
    expect(addLayer(withRegions("r1"), "sepia").layers[0]?.area).toBe(
      "outside",
    );
  });

  it("move up and down, and stay put at either end", () => {
    let doc = addLayer(addLayer(emptyDocument(10, 10), "blur"), "negative");
    doc = moveLayer(doc, "l1", 1);
    expect(doc.layers.map((l) => l.id)).toEqual(["l2", "l1"]);
    expect(moveLayer(doc, "l1", 1)).toBe(doc);
  });

  it("toggle single regions, and go back to all when every region is on", () => {
    let doc = addLayer(withRegions("r1", "r2", "r3"), "blur");
    doc = toggleLayerRegion(doc, "l1", "r2");
    expect(doc.layers[0]?.regions).toEqual(["r1", "r3"]);
    doc = toggleLayerRegion(doc, "l1", "r1");
    expect(doc.layers[0]?.regions).toEqual(["r3"]);
    doc = toggleLayerRegion(doc, "l1", "r1");
    doc = toggleLayerRegion(doc, "l1", "r2");
    expect(doc.layers[0]?.regions).toBeNull();
  });

  it("lose a removed region from their list", () => {
    let doc = addLayer(withRegions("r1", "r2"), "blur");
    doc = toggleLayerRegion(doc, "l1", "r1");
    expect(removeRegion(doc, "r2").layers[0]?.regions).toEqual([]);
  });

  it("describe themselves in plain words", () => {
    const doc = addLayer(
      addLayer(withRegions("r1", "r2"), "blur"),
      "grayscale",
    );
    expect(describeLayer(doc, doc.layers[0]!)).toBe(
      "Blur 16 px, outside 2 regions",
    );
    expect(amountText("grayscale", 100)).toBe("100%");
    expect(amountText("brightness", -20)).toBe("-20");
  });
});

describe("soft edges", () => {
  it("turn between pixels and a share of the half width", () => {
    const r = region("r1", { width: 200, height: 80, feather: 10 });
    expect(featherPercent(r)).toBe(25);
    expect(featherFromPercent(r, 50)).toBe(20);
    expect(featherPercent({ ...r, feather: 500 })).toBe(100);
  });
});

describe("history", () => {
  it("joins changes with the same key into one step", () => {
    const history = new History(0);
    history.push(1, "amount:l1");
    history.push(2, "amount:l1");
    history.push(3, "amount:l1");
    history.push(4, "feather:r1");
    expect(history.undo()).toBe(3);
    expect(history.undo()).toBe(0);
    expect(history.canUndo).toBe(false);
    expect(history.redo()).toBe(3);
  });

  it("starts a new step after seal, and forgets the redo list on a new change", () => {
    const history = new History("a");
    history.push("b", "drag");
    history.seal();
    history.push("c", "drag");
    expect(history.undo()).toBe("b");
    history.push("d");
    expect(history.canRedo).toBe(false);
    expect(history.undo()).toBe("b");
  });

  it("keeps at most 100 steps", () => {
    const history = new History(0);
    for (let i = 1; i <= 150; i++) history.push(i);
    let steps = 0;
    while (history.undo() !== null) steps++;
    expect(steps).toBe(100);
    expect(history.current).toBe(50);
  });
});
