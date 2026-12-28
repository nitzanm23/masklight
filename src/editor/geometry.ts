/**
 * MaskLight: the geometry of regions on the canvas.
 *
 * Every function here works in pixels of the original photo and has no DOM, so the tests can
 * check them directly. The stage turns pointer positions into photo pixels before it calls them.
 */

import { MIN_SIDE, type Region } from "./model";

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The eight resize handles, by compass direction, and the body of the region for moving. */
export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
export type Grip = Handle | "move";

export const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/** Where a handle sits on a box. */
export function handlePoint(box: Box, handle: Handle): Point {
  const left = box.x;
  const right = box.x + box.width;
  const top = box.y;
  const bottom = box.y + box.height;
  const middleX = box.x + box.width / 2;
  const middleY = box.y + box.height / 2;
  const x = handle.includes("w")
    ? left
    : handle.includes("e")
      ? right
      : middleX;
  const y = handle.includes("n")
    ? top
    : handle.includes("s")
      ? bottom
      : middleY;
  return { x, y };
}

/** Whether a point is on the region's shape, with some slack around the edge. */
export function contains(region: Region, point: Point, slack = 0): boolean {
  const { x, y, width, height } = region;
  if (region.shape === "rectangle")
    return (
      point.x >= x - slack &&
      point.x <= x + width + slack &&
      point.y >= y - slack &&
      point.y <= y + height + slack
    );
  const rx = width / 2 + slack;
  const ry = height / 2 + slack;
  const dx = (point.x - (x + width / 2)) / rx;
  const dy = (point.y - (y + height / 2)) / ry;
  return dx * dx + dy * dy <= 1;
}

/** The region under a point. The last one in the list is drawn on top, so it wins. */
export function regionAt(
  regions: Region[],
  point: Point,
  slack = 0,
): Region | null {
  for (let i = regions.length - 1; i >= 0; i--) {
    const region = regions[i] as Region;
    if (contains(region, point, slack)) return region;
  }
  return null;
}

/** The handle of a box under a point, within reach pixels. */
export function handleAt(box: Box, point: Point, reach: number): Handle | null {
  for (const handle of HANDLES) {
    const spot = handlePoint(box, handle);
    if (
      Math.abs(spot.x - point.x) <= reach &&
      Math.abs(spot.y - point.y) <= reach
    )
      return handle;
  }
  return null;
}

/** The box a drag from a to b draws. With square, the shorter side grows to match. */
export function boxFromDrag(a: Point, b: Point, square = false): Box {
  let width = Math.abs(b.x - a.x);
  let height = Math.abs(b.y - a.y);
  if (square) width = height = Math.max(width, height);
  return {
    x: b.x < a.x ? a.x - width : a.x,
    y: b.y < a.y ? a.y - height : a.y,
    width,
    height,
  };
}

/**
 * The box after dragging a grip by dx and dy. A resize never flips the box over: the side
 * being dragged stops MIN_SIDE pixels before the opposite side.
 */
export function dragBox(start: Box, grip: Grip, dx: number, dy: number): Box {
  if (grip === "move") return { ...start, x: start.x + dx, y: start.y + dy };
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;
  if (grip.includes("w")) left = Math.min(left + dx, right - MIN_SIDE);
  if (grip.includes("e")) right = Math.max(right + dx, left + MIN_SIDE);
  if (grip.includes("n")) top = Math.min(top + dy, bottom - MIN_SIDE);
  if (grip.includes("s")) bottom = Math.max(bottom + dy, top + MIN_SIDE);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Keeps a box's center on the photo, so a region can never be lost off the edge. */
export function keepOnPhoto(box: Box, width: number, height: number): Box {
  const x = Math.min(Math.max(box.x, -box.width / 2), width - box.width / 2);
  const y = Math.min(Math.max(box.y, -box.height / 2), height - box.height / 2);
  return { ...box, x, y };
}

/** The scale that fits the photo in a frame with a margin on every side, never above 1. */
export function fitScale(
  photo: { width: number; height: number },
  frame: { width: number; height: number },
  margin: number,
): number {
  const width = Math.max(frame.width - margin * 2, 1);
  const height = Math.max(frame.height - margin * 2, 1);
  return Math.min(width / photo.width, height / photo.height, 1);
}

/** The zoom steps the zoom buttons move between, as a share of the photo's size. */
export const ZOOM_STEPS = [
  0.05, 0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.5, 2, 3, 4,
];

/** The next zoom step above or below a zoom level that may sit between steps. */
export function stepZoom(current: number, direction: 1 | -1): number {
  if (direction > 0)
    return ZOOM_STEPS.find((step) => step > current + 1e-6) ?? current;
  return (
    [...ZOOM_STEPS].reverse().find((step) => step < current - 1e-6) ?? current
  );
}

/** Rounds to tenths of a pixel, the precision the document keeps. */
export const tenth = (value: number) => Math.round(value * 10) / 10;

/** A box with every measure rounded to tenths. */
export const roundBox = (box: Box): Box => ({
  x: tenth(box.x),
  y: tenth(box.y),
  width: tenth(box.width),
  height: tenth(box.height),
});
