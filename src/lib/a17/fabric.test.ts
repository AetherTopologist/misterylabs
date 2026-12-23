import { describe, expect, it } from "vitest";
import { geographicGrid, weaveFabric } from "./fabric";
import { computePlate } from "./field";
import { brownZero, convexHull, expandHull, fitAffine, fitBidir, invJacobianDet, pointInPoly } from "./kernel";
import { HISTORICAL_POINTS } from "./presets";
import golden from "./golden.json";

const square = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

const domain = { safeHull: [] as { x: number; y: number }[], llHull: [] as { x: number; y: number }[], lon0: 0, lon1: 4, lat0: 0, lat1: 4 };

describe("cartographer fabric", () => {
  it("tessellates a geographic cell instead of leaving it as one quad", () => {
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: lon * 10, y: lat * 10 + 0.2 * lon * lon, det: -1 }),
      ...domain,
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
    const span = { safeHull: [], llHull: [], lon0: 0, lon1: 8, lat0: 0, lat1: 8 };
    const at = (lon: number, lat: number) => ({ x: lon, y: -lat, det: -1 });
    const fine = weaveFabric({ ...span, at, lonStep: 2, latStep: 2 });
    const coarse = weaveFabric({ ...span, at, lonStep: 4, latStep: 4 });
    expect(fine.cells).toBe(coarse.cells * 4);
    expect(fine.lonStep).toBe(2);
    expect(coarse.lonStep).toBe(4);
  });

  it("keeps checkerboard parity when the displayed domain shifts", () => {
    const at = (lon: number, lat: number) => ({ x: lon, y: -lat, det: -1 });
    const parityAt = (lon0: number, lat0: number) => {
      const fabric = weaveFabric({
        at,
        safeHull: [],
        llHull: [],
        lon0,
        lon1: lon0 + 8,
        lat0,
        lat1: lat0 + 8,
        lonStep: 2,
        latStep: 2,
      });
      const hit = fabric.patches.find((patch) =>
        patch.geo.every((g) => g.lon >= 4 - 1e-6 && g.lon <= 6 + 1e-6 && g.lat >= 4 - 1e-6 && g.lat <= 6 + 1e-6),
      );
      return hit?.parity;
    };
    expect(parityAt(0, 0)).toBe(parityAt(1, 1));
    expect(parityAt(0, 0)).toBe(parityAt(2, 0));
    const fabric = weaveFabric({
      at,
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 8,
      lat0: 0,
      lat1: 8,
      lonStep: 2,
      latStep: 2,
    });
    const cell = (lon: number, lat: number) =>
      fabric.patches.find((patch) =>
        patch.geo.every((g) => g.lon >= lon - 1e-6 && g.lon <= lon + 2 + 1e-6 && g.lat >= lat - 1e-6 && g.lat <= lat + 2 + 1e-6),
      );
    expect(cell(4, 4)?.parity).not.toBe(cell(6, 4)?.parity);
  });

  it("aligns cell edges with the graticule grid", () => {
    const grid = geographicGrid({ lon0: 0.4, lon1: 9.2, lat0: -1.2, lat1: 6.4, lonStep: 2, latStep: 2 });
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: lon, y: -lat, det: -1 }),
      safeHull: [],
      llHull: [],
      lon0: 0.4,
      lon1: 9.2,
      lat0: -1.2,
      lat1: 6.4,
      lonStep: 2,
      latStep: 2,
    });
    const lonSet = new Set(grid.lons.map((lon) => lon.toFixed(6)));
    const latSet = new Set(grid.lats.map((lat) => lat.toFixed(6)));
    expect(fabric.lonStep).toBe(grid.lonStep);
    expect(fabric.latStep).toBe(grid.latStep);
    for (const patch of fabric.patches) {
      for (const g of patch.geo) {
        const onLon = lonSet.has(g.lon.toFixed(6));
        const onLat = latSet.has(g.lat.toFixed(6));
        const interior =
          Math.abs(g.lon / fabric.lonStep - Math.round(g.lon / fabric.lonStep)) > 1e-6 ||
          Math.abs(g.lat / fabric.latStep - Math.round(g.lat / fabric.latStep)) > 1e-6;
        expect(onLon || interior).toBe(true);
        expect(onLat || interior).toBe(true);
      }
    }
  });

  it("discloses requested and effective spacing when the cell cap triggers", () => {
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: lon, y: -lat, det: -1 }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 40,
      lat0: 0,
      lat1: 40,
      lonStep: 0.25,
      latStep: 0.5,
    });
    expect(fabric.cells).toBeLessThanOrEqual(1600);
    expect(fabric.requestedLonStep).toBe(0.25);
    expect(fabric.requestedLatStep).toBe(0.5);
    expect(fabric.lonStep).toBeGreaterThan(fabric.requestedLonStep);
    expect(fabric.note).toContain("Requested 0.25° by 0.5°");
    expect(fabric.note).toContain(`Effective ${fabric.lonStep}° by ${fabric.latStep}°`);
  });

  it("does not call a north-up affine map folded", () => {
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: 20 * lon, y: -15 * lat, det: 20 * -15 }),
      ...domain,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabric.orientation).toBe("expected");
    expect(fabric.patches.every((patch) => patch.status === "valid")).toBe(true);
  });

  it("does not call a globally reflected affine map folded", () => {
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: 20 * lon, y: 15 * lat, det: 20 * 15 }),
      ...domain,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabric.orientation).toBe("reflected");
    expect(fabric.patches.some((patch) => patch.status === "folded")).toBe(false);
    expect(fabric.note).toContain("not a fold");
  });

  it("flags a local reversal, a near-singular patch, and image overlap separately", () => {
    const folded = weaveFabric({
      at: (lon, lat) => ({ x: lon * 10, y: -lat * 10, det: lon >= 2 ? 1 : -1 }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 4,
      lat0: 0,
      lat1: 2,
      lonStep: 2,
      latStep: 2,
    });
    expect(folded.orientation).toBe("expected");
    expect(folded.patches.some((patch) => patch.status === "folded")).toBe(true);
    expect(folded.patches.some((patch) => patch.status === "valid")).toBe(true);
    expect(folded.patches.some((patch) => patch.status === "overlap")).toBe(false);

    const overlapping = weaveFabric({
      at: (lon, lat) => ({ x: lon, y: lat * lat, det: -1 }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 2,
      lat0: -2,
      lat1: 2,
      lonStep: 2,
      latStep: 2,
    });
    expect(overlapping.patches.some((patch) => patch.status === "overlap")).toBe(true);
    expect(overlapping.patches.some((patch) => patch.status === "folded")).toBe(false);

    const singular = weaveFabric({
      at: (lon, lat) => ({
        x: lon * 10,
        y: -lat * 10,
        det: Math.abs(lat) < 0.2 ? 1e-9 : -1,
      }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 2,
      lat0: -2,
      lat1: 2,
      lonStep: 1,
      latStep: 1,
    });
    expect(singular.patches.some((patch) => patch.status === "singular")).toBe(true);
    expect(singular.patches.some((patch) => patch.status === "folded")).toBe(false);
  });

  it("keeps hull classes independent of determinant sign", () => {
    const fabric = weaveFabric({
      at: (lon, lat) => ({ x: lon, y: -lat, det: -400 }),
      safeHull: [],
      llHull: square(0, 0, 1, 1),
      lon0: 0,
      lon1: 4,
      lat0: 0,
      lat1: 2,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabric.patches.some((patch) => patch.status === "extrapolated")).toBe(true);
    expect(fabric.patches.some((patch) => patch.status === "valid")).toBe(true);
    expect(fabric.patches.some((patch) => patch.status === "folded")).toBe(false);
    const outside = weaveFabric({
      at: (lon, lat) => ({ x: lon + 10, y: -lat, det: -400 }),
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

  it("reads the historical 17-point determinants as the expected north-up sign", () => {
    const xy = HISTORICAL_POINTS.map((p) => ({ x: p.x, y: p.y }));
    const ll = HISTORICAL_POINTS.map((p) => ({ lon: p.lon, lat: p.lat }));
    const model = fitBidir(xy, ll, 0.01);
    const aff = fitAffine(ll, xy);
    const affDet = aff.ax[0] * aff.ay[1] - aff.ax[1] * aff.ay[0];
    expect(affDet).toBeLessThan(0);
    const dets = HISTORICAL_POINTS.map((p) => invJacobianDet(model, p.lon, p.lat));
    expect(dets.every((det) => det < 0)).toBe(true);
    const hull = expandHull(convexHull(ll.map((p) => ({ x: p.lon, y: p.lat }))), 1.02);
    let inside = 0;
    let reversed = 0;
    for (let lon = 10; lon <= 74; lon += 1) {
      for (let lat = -24; lat <= 38; lat += 1) {
        if (!pointInPoly({ x: lon, y: lat }, hull)) continue;
        inside++;
        if (invJacobianDet(model, lon, lat) >= 0) reversed++;
      }
    }
    expect(inside).toBeGreaterThan(2000);
    expect(reversed).toBe(0);
    golden.queries_ll.forEach((q, i) => {
      expect(invJacobianDet(model, q[0]!, q[1]!)).toBeCloseTo(golden.jacobian_inv_det[i]!, 6);
    });
    const fabric = weaveFabric({
      at: (lon, lat) => {
        const hit = { lon, lat };
        const x = aff.ax[0] * hit.lon + aff.ax[1] * hit.lat + aff.ax[2];
        const y = aff.ay[0] * hit.lon + aff.ay[1] * hit.lat + aff.ay[2];
        return { x, y, det: affDet };
      },
      safeHull: [],
      llHull: [],
      lon0: Math.min(...ll.map((p) => p.lon)),
      lon1: Math.max(...ll.map((p) => p.lon)),
      lat0: Math.min(...ll.map((p) => p.lat)),
      lat1: Math.max(...ll.map((p) => p.lat)),
      lonStep: 4,
      latStep: 4,
    });
    expect(fabric.orientation).toBe("expected");
    expect(fabric.patches.some((patch) => patch.status === "folded")).toBe(false);
  });
});

describe("plate graticule orientation", () => {
  it("draws the historical graticule instead of treating north-up as a fold", () => {
    const points = HISTORICAL_POINTS.map((p, index) => ({
      id: `h${index}`,
      name: p.name,
      x: p.x,
      y: p.y,
      homeX: p.x,
      homeY: p.y,
      lon: p.lon,
      lat: p.lat,
      fit: true,
      withhold: false,
      vertex: false,
      source: "historical" as const,
      ready: true,
    }));
    const stage = computePlate({
      points,
      allowHistorical: true,
      ghosts: [],
      lambda: 0.01,
      lonStep: 8,
      latStep: 8,
      showGraticule: true,
      showDeform: false,
      showField: false,
      weave: true,
      surface: "plane",
      quantity: "H",
      normal: 1,
      sigma: 0,
      percentile: 98,
      resolution: 8,
      probeDeg: 2,
      sphereRkm: 6371,
      plateW: 3600,
      plateH: 3600,
      doLoo: false,
      brown: brownZero(1800, 1800, 1800),
      compare: null,
    });
    expect(stage.errors).toBeNull();
    expect(stage.graticule.length).toBeGreaterThan(4);
    expect(stage.graticule.every((line) => line.folded === false)).toBe(true);
    expect(stage.fabric).not.toBeNull();
    expect(stage.fabric!.orientation).toBe("expected");
    expect(stage.fabric!.lonStep).toBe(8);
    expect(stage.localReversals).toBe(0);
    expect(stage.foldNeg).toBe(stage.foldSamples);
    const counts: Record<string, number> = {};
    for (const patch of stage.fabric!.patches) counts[patch.status] = (counts[patch.status] ?? 0) + 1;
    expect(counts.folded ?? 0).toBe(0);
    expect(counts.overlap ?? 0).toBe(0);
    const edgeLon = new Set<string>();
    for (const patch of stage.fabric!.patches) {
      for (const g of patch.geo) {
        if (Math.abs(g.lon / 8 - Math.round(g.lon / 8)) < 1e-6) edgeLon.add(g.lon.toFixed(4));
      }
    }
    const grid = geographicGrid({
      lon0: Math.min(...points.map((p) => p.lon)) - 1,
      lon1: Math.max(...points.map((p) => p.lon)) + 1,
      lat0: Math.min(...points.map((p) => p.lat)) - 0.8,
      lat1: Math.max(...points.map((p) => p.lat)) + 0.8,
      lonStep: 8,
      latStep: 8,
    });
    for (const lon of grid.lons) expect(edgeLon.has(lon.toFixed(4))).toBe(true);
  });
});
