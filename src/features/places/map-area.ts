import type { Schema } from "@/lib/api/types";

export type MapArea = {
  bounds: Schema["MapQuery"]["bounds"];
  center: Schema["Position"];
};

/** The most places one map request returns (MapQuery's limit maximum). */
export const MAP_PAGE_LIMIT = 100;

// Expand the visible bounds outward to a grid sized from the view, so small
// pans and the camera settling produce the same request (and cache entry).
// The grid is a quarter of the larger side, rounded down to 1, 2 or 5 × 10ⁿ.
export function snapArea({ bounds, center }: MapArea): MapArea {
  const span = Math.max(bounds.north - bounds.south, bounds.east - bounds.west, 1e-6);
  const raw = span / 4;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [5, 2, 1].map((n) => n * magnitude).find((n) => n <= raw) ?? magnitude;
  const fix = (value: number) => Number(value.toFixed(10));
  const down = (value: number) => fix(Math.floor(value / step) * step);
  const up = (value: number) => fix(Math.ceil(value / step) * step);
  return {
    bounds: {
      south: Math.max(-90, down(bounds.south)),
      west: Math.max(-180, down(bounds.west)),
      north: Math.min(90, up(bounds.north)),
      east: Math.min(180, up(bounds.east)),
    },
    // Ordering by distance only needs a coarse origin.
    center: { latitude: fix(Math.round(center.latitude / step) * step), longitude: fix(Math.round(center.longitude / step) * step) },
  };
}

export function containsPosition(area: MapArea, { latitude, longitude }: Schema["Position"]) {
  const { south, west, north, east } = area.bounds;
  return latitude >= south && latitude <= north && longitude >= west && longitude <= east;
}

export type ScreenRect = { top: number; bottom: number; left: number; right: number };

/**
 * Pixel offset that brings `point` to the middle of `safe`, or null when the
 * point is already inside it (no camera move).
 */
export function revealOffset(point: { x: number; y: number }, safe: ScreenRect): { dx: number; dy: number } | null {
  if (safe.bottom <= safe.top || safe.right <= safe.left) return null;
  if (point.x >= safe.left && point.x <= safe.right && point.y >= safe.top && point.y <= safe.bottom) return null;
  return { dx: point.x - (safe.left + safe.right) / 2, dy: point.y - (safe.top + safe.bottom) / 2 };
}
