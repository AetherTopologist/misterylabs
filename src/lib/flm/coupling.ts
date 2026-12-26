/**
 * Display coupling for the limb overlays.
 * Reference is the archived raster and the only frame used in numerical comparisons.
 * Custom may preview an optic without moving those numbers.
 * Coupled puts the photograph and the geometry through one map, then recomputes the display quantities.
 */
import type { XY } from "../a17/kernel";
import { isIdentityModel, opticalForward, opticalInverse, type OpticalModel } from "../a17/optics";

export type LayerMode = "reference" | "custom" | "coupled";

export const LAYER_NOTES: Record<LayerMode, string> = {
  reference: "Reference keeps the photograph and the archived geometry in the observed raster. Numerical comparisons use only this frame.",
  custom: "Custom can preview an experimental optic on the photograph alone. Archived curves are not drawn on that preview, and they are not rewritten.",
  coupled: "Coupled draws the photograph, the historical curve, the recomputed curve, the normals, the evolute and the UV grid through the same optical map. Display curvature is recomputed there. The archived circle is left as archived.",
};

export function displayPoint(point: XY, mode: LayerMode, model: OpticalModel): XY | null {
  if (mode !== "coupled" || isIdentityModel(model)) return { x: point.x, y: point.y };
  const mapped = opticalInverse(point, model);
  return mapped ? { x: mapped.x, y: mapped.y } : null;
}

export function storePoint(point: XY, mode: LayerMode, model: OpticalModel): XY | null {
  if (mode !== "coupled" || isIdentityModel(model)) return { x: point.x, y: point.y };
  const mapped = opticalForward(point, model);
  return Number.isFinite(mapped.x) && Number.isFinite(mapped.y) ? { x: mapped.x, y: mapped.y } : null;
}

export function mapPolyline(points: XY[], mode: LayerMode, model: OpticalModel): XY[] {
  const mapped: XY[] = [];
  for (const point of points) {
    const next = displayPoint(point, mode, model);
    if (next) mapped.push(next);
  }
  return mapped;
}

export function recomputedNormal(polyline: XY[], index: number): { nx: number; ny: number } | null {
  if (polyline.length < 2 || index < 0 || index >= polyline.length) return null;
  const previous = polyline[Math.max(0, index - 1)]!;
  const next = polyline[Math.min(polyline.length - 1, index + 1)]!;
  const tx = next.x - previous.x;
  const ty = next.y - previous.y;
  const length = Math.hypot(tx, ty) || 1;
  return { nx: -ty / length, ny: tx / length };
}

export function recomputedEvolute(polyline: XY[]): XY | null {
  if (polyline.length < 5) return null;
  const index = Math.floor(polyline.length / 2);
  const a = polyline[index - 2]!;
  const b = polyline[index]!;
  const c = polyline[index + 2]!;
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (!Number.isFinite(d) || Math.abs(d) < 1e-6) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  return {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
}

/** A coupled display coordinate is not subtracted from an archived residual. */
export function framesComparable(left: LayerMode, right: LayerMode): boolean {
  return left === "reference" && right === "reference";
}
