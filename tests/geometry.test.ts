/**
 * MaskLight: geometry tests.
 *
 * The geometry of regions on the canvas, in photo pixels.
 */

import { describe, expect, it } from "vitest";
import {
  boxFromDrag,
  contains,
  dragBox,
  fitScale,
  handleAt,
  keepOnPhoto,
  regionAt,
  stepZoom,
} from "../src/editor/geometry";
import type { Region } from "../src/editor/model";
import { platformOf } from "../src/site/platform";

const ellipse: Region = {
  id: "r1",
  shape: "ellipse",
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  feather: 0,
};
const square: Region = { ...ellipse, id: "r2", shape: "rectangle" };

describe("hits", () => {
  it("tell an ellipse from its bounding box", () => {
    expect(contains(ellipse, { x: 50, y: 25 })).toBe(true);
    expect(contains(ellipse, { x: 3, y: 3 })).toBe(false);
    expect(contains(square, { x: 3, y: 3 })).toBe(true);
    expect(contains(square, { x: 103, y: 3 }, 4)).toBe(true);
  });

  it("pick the region drawn on top", () => {
    expect(regionAt([square, ellipse], { x: 50, y: 25 })?.id).toBe("r1");
    expect(regionAt([square, ellipse], { x: 2, y: 2 })?.id).toBe("r2");
    expect(regionAt([ellipse], { x: 300, y: 300 })).toBeNull();
  });

  it("find the handle under the pointer", () => {
    expect(handleAt(square, { x: 101, y: 49 }, 5)).toBe("se");
    expect(handleAt(square, { x: 50, y: -2 }, 5)).toBe("n");
    expect(handleAt(square, { x: 50, y: 25 }, 5)).toBeNull();
  });
});

describe("drags", () => {
  it("draw a box in any direction, and a square with Shift", () => {
    expect(boxFromDrag({ x: 50, y: 50 }, { x: 10, y: 80 })).toEqual({
      x: 10,
      y: 50,
      width: 40,
      height: 30,
    });
    expect(boxFromDrag({ x: 0, y: 0 }, { x: 40, y: 10 }, true)).toEqual({
      x: 0,
      y: 0,
      width: 40,
      height: 40,
    });
  });

  it("move and resize, and never turn a box inside out", () => {
    expect(dragBox(square, "move", 5, -5)).toMatchObject({
      x: 5,
      y: -5,
      width: 100,
    });
    expect(dragBox(square, "se", 20, 10)).toEqual({
      x: 0,
      y: 0,
      width: 120,
      height: 60,
    });
    expect(dragBox(square, "w", 500, 0)).toEqual({
      x: 92,
      y: 0,
      width: 8,
      height: 50,
    });
  });

  it("keep the center of a region on the photo", () => {
    expect(
      keepOnPhoto({ x: -90, y: 400, width: 100, height: 50 }, 300, 200),
    ).toEqual({
      x: -50,
      y: 175,
      width: 100,
      height: 50,
    });
  });
});

describe("zoom", () => {
  it("fits inside the margin, and never past the photo's own size", () => {
    expect(
      fitScale({ width: 2000, height: 1000 }, { width: 1040, height: 800 }, 20),
    ).toBe(0.5);
    expect(
      fitScale({ width: 200, height: 100 }, { width: 1000, height: 800 }, 20),
    ).toBe(1);
  });

  it("steps from wherever it is to the next stop", () => {
    expect(stepZoom(0.54, 1)).toBe(0.67);
    expect(stepZoom(0.54, -1)).toBe(0.5);
    expect(stepZoom(4, 1)).toBe(4);
  });
});

describe("download platform", () => {
  it("reads the operating system from the user agent", () => {
    const mac =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
    expect(platformOf(mac)).toBe("mac");
    expect(platformOf(mac, 5)).toBe("other");
    expect(platformOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
      "windows",
    );
    expect(platformOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile")).toBe(
      "other",
    );
    expect(platformOf("Mozilla/5.0 (X11; Linux x86_64)")).toBe("other");
  });
});
