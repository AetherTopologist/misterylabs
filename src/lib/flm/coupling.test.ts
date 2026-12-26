import { describe, expect, it } from "vitest";
import { familyModel, opticalInverse } from "../a17/optics";
import { HISTORICAL_CIRCLE } from "./provenance";
import { HISTORICAL_MODEL, sampleNormals, uvGrid } from "./limb";
import { displayPoint, framesComparable, mapPolyline, recomputedEvolute, recomputedNormal, storePoint } from "./coupling";

describe("optical layer coupling", () => {
  const model = familyModel("barrel", 1440, 960);

  it("leaves the archived frame untouched in reference and custom", () => {
    const point = { x: HISTORICAL_CIRCLE.cx, y: 120 };
    expect(displayPoint(point, "reference", model)).toEqual(point);
    expect(displayPoint(point, "custom", model)).toEqual(point);
    expect(storePoint(point, "custom", model)).toEqual(point);
    expect(HISTORICAL_CIRCLE.r).toBeCloseTo(8022.8, 1);
  });

  it("uses the same inverse as the photograph when coupled", () => {
    const sampled = sampleNormals(HISTORICAL_MODEL, 1440, 960, 12);
    const curve = mapPolyline(sampled.curve, "coupled", model);
    expect(curve.length).toBeGreaterThan(4);
    expect(curve.length).toBeLessThan(sampled.curve.length);
    const source = sampled.curve.find((point) => opticalInverse(point, model))!;
    const coupled = displayPoint(source, "coupled", model);
    const inverse = opticalInverse(source, model);
    expect(coupled?.x).toBeCloseTo(inverse?.x ?? 0, 6);
    expect(coupled?.y).toBeCloseTo(inverse?.y ?? 0, 6);
    const back = storePoint(coupled!, "coupled", model);
    expect(back?.x).toBeCloseTo(source.x, 2);
    expect(back?.y).toBeCloseTo(source.y, 2);
    const normal = recomputedNormal(curve, 2);
    const previous = curve[1]!;
    const next = curve[3]!;
    expect(normal).not.toBeNull();
    expect(Math.abs(normal!.nx * (next.x - previous.x) + normal!.ny * (next.y - previous.y))).toBeLessThan(1e-6);
    const evolute = recomputedEvolute(curve);
    const pushed = displayPoint({ x: HISTORICAL_CIRCLE.cx, y: HISTORICAL_CIRCLE.cy }, "coupled", model);
    expect(evolute).not.toBeNull();
    expect(Math.hypot((evolute?.x ?? 0) - (pushed?.x ?? 0), (evolute?.y ?? 0) - (pushed?.y ?? 0))).toBeGreaterThan(1);
    const uv = mapPolyline(uvGrid(HISTORICAL_MODEL, 1440, 960).slice(0, 12).map((record) => ({ x: record.x, y: record.y })), "coupled", model);
    expect(uv.length).toBeGreaterThan(0);
    expect(framesComparable("coupled", "reference")).toBe(false);
    expect(framesComparable("reference", "reference")).toBe(true);
    expect(framesComparable("custom", "reference")).toBe(false);
  });
});
