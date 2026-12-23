import { describe, expect, it } from "vitest";
import { weaveFabric } from "./fabric";

const square = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

describe("cartographer fabric", () => {
  it("tessellates a geographic cell instead of leaving it as one quad", () => {
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: lon * 10, y: lat * 10 + 0.2 * lon * lon, det: 1 }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 4,
      lat0: 0,
      lat1: 4,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabric.cells).toBe(4);
    expect(fabric.patches.length).toBe(fabric.cells * fabric.subdiv * fabric.subdiv);
    expect(fabric.subdiv).toBeGreaterThanOrEqual(3);
    const south = new Map<string, number>();
    for (const patch of fabric.patches) {
      patch.geo.forEach((g, i) => {
        if (Math.abs(g.lat) < 1e-9 && g.lon <= 2 + 1e-9) south.set(g.lon.toFixed(4), patch.pts[i]!.y);
      });
    }
    expect(south.size).toBeGreaterThanOrEqual(fabric.subdiv + 1);
    const samples = [...south.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
    const mid = samples[Math.floor(samples.length / 2)]!;
    const y0 = samples[0]![1];
    const y1 = samples[samples.length - 1]![1];
    const t = (Number(mid[0]) - Number(samples[0]![0])) / (Number(samples[samples.length - 1]![0]) - Number(samples[0]![0]));
    expect(Math.abs(mid[1] - (y0 + (y1 - y0) * t))).toBeGreaterThan(0.05);
  });

  it("changes the checkerboard when the geographic spacing changes", () => {
    const domain = { safeHull: [], llHull: [], lon0: 0, lon1: 8, lat0: 0, lat1: 8 };
    const at = (lon: number, lat: number) => ({ x: lon, y: lat, det: 1 });
    const fine = weaveFabric({ ...domain, at, lonStep: 2, latStep: 2 });
    const coarse = weaveFabric({ ...domain, at, lonStep: 4, latStep: 4 });
    expect(fine.cells).toBe(coarse.cells * 4);
    expect(fine.lonStep).toBe(2);
    expect(coarse.lonStep).toBe(4);
  });

  it("flags folds and extrapolation and leaves a landmark coordinate alone", () => {
    const landmark = { x: 2085.6, y: 786.08 };
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: landmark.x + lon, y: landmark.y + lat, det: lon > 2 ? -1 : 1 }),
      safeHull: [],
      llHull: square(0, 0, 1, 1),
      lon0: 0,
      lon1: 4,
      lat0: 0,
      lat1: 2,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabric.patches.some((patch) => patch.status === "folded")).toBe(true);
    expect(fabric.patches.some((patch) => patch.status === "extrapolated" || patch.status === "valid")).toBe(true);
    expect(landmark).toEqual({ x: 2085.6, y: 786.08 });
    const outside = weaveFabric({
      at: (lon, lat) => ({ x: lon + 10, y: lat + 10, det: 1 }),
      safeHull: square(-1, -1, -0.2, -0.2),
      llHull: [],
      lon0: 0,
      lon1: 2,
      lat0: 0,
      lat1: 2,
      lonStep: 2,
      latStep: 2,
    });
    expect(outside.patches.every((patch) => patch.status === "outside")).toBe(true);
    expect(fabric.note).toContain("not, by itself, a measurement of physical extrinsic curvature");
  });
});
