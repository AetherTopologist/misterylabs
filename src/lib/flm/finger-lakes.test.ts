import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HISTORICAL_POINTS } from "../a17/presets";
import { HISTORICAL_LOO_KM } from "../a17/provenance";
import { analyticalLandmarks, familyModel, isIdentityModel, mappingReport } from "../a17/optics";
import { pointInPoly } from "../a17/kernel";
import { CONTROL_SETS, HISTORICAL_LOO, controlSet } from "./datasets";
import { compareHistoricalLoo, historicalLooRmseKm, leaveOneOut } from "./diagnostics";
import { HISTORICAL_MODEL, curvatureOf, fitCircle, fitParabola, sampleNormals, uvGrid } from "./limb";
import { RESERVED_MODEL } from "./model";
import { FRAME_WARNING, OPENING, SUPPORT_NOTE, buildFingerPlate, imageHull, inSupport } from "./plate";
import { FIT_SHA256, HISTORICAL_CIRCLE, HISTORICAL_LOO_LAMBDA, LIMB_SCRIPT_SHA256, NASA_SHA256, PLATE_SHA256 } from "./provenance";
import { canTransferLandmarks, registrationVerdict } from "./registration";

const root = "public/observatory/finger-lakes";

function sha(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function csvRows(path: string): string[][] {
  return readFileSync(path, "utf8").trim().split(/\r?\n/).slice(1).map((line) => line.split(","));
}

describe("Finger Lakes historical recovery", () => {
  it("keeps the three landmark tables under their archive names", () => {
    expect(CONTROL_SETS.map((set) => [set.file, set.points.length])).toEqual([
      ["control_points.csv", 24],
      ["control_points_23x.csv", 22],
      ["control_points 15x.csv", 14],
    ]);
    expect(controlSet("control_points.csv").points.map((point) => point.name)).toContain("LikeOneida-W_A");
    expect(controlSet("control_points.csv").points.map((point) => point.name)).toContain("EerieA");
    const latest = new Set(controlSet("control_points.csv").points.map((point) => point.name));
    const earlier = new Set(controlSet("control_points_23x.csv").points.map((point) => point.name));
    expect([...latest].filter((name) => !earlier.has(name)).sort()).toEqual(["LakeEerie-NW_A", "LakeSimcoe-B"]);
    expect(HISTORICAL_LOO.map((row) => row.name)).toEqual(controlSet("control_points 15x.csv").points.map((point) => point.name));
  });

  it("matches the archived files byte for byte", () => {
    expect(sha(`${root}/historical/ISS031-E-123071_lrg.jpg`)).toBe(PLATE_SHA256);
    expect(sha(`${root}/nasa/ISS031-E-123071_EOL_large.jpg`)).toBe(NASA_SHA256);
    expect(sha(`${root}/historical/ISS031-E-123071_lrg_fit_summary.json`)).toBe(FIT_SHA256);
    expect(sha(`${root}/historical/process_iss_limb.py`)).toBe(LIMB_SCRIPT_SHA256);
    const sums = readFileSync(`${root}/SHA256SUMS.txt`, "utf8");
    expect(sums).toContain(PLATE_SHA256);
    expect(sums).toContain("historical/control_points 15x.csv");
  });

  it("reproduces the archived leave-one-out table at λ = 0.01 and keeps it distinct from other tables", () => {
    const report = leaveOneOut(controlSet("control_points 15x.csv").points, HISTORICAL_LOO_LAMBDA);
    const comparison = compareHistoricalLoo(report.loo, HISTORICAL_LOO_LAMBDA);
    expect(comparison.compared).toBe(true);
    expect(comparison.maxAbsKm).toBeLessThan(1e-6);
    expect(report.loo[0]?.errKm).toBeCloseTo(HISTORICAL_LOO[0]!.errKm, 6);
    const other = leaveOneOut(controlSet("control_points.csv").points, HISTORICAL_LOO_LAMBDA);
    expect(compareHistoricalLoo(other.loo).compared).toBe(false);
    expect(historicalLooRmseKm()).toBeGreaterThan(20);
  });

  it("reproduces the archived circle, normals, curvature and UV grid", () => {
    const curve = csvRows(`${root}/historical/ISS031-E-123071_lrg_bestfit_curve.csv`);
    const sampled = sampleNormals(HISTORICAL_MODEL, 1440, 960, 24);
    expect(sampled.curve).toHaveLength(curve.length);
    expect(sampled.curve[0]?.x).toBeCloseTo(Number(curve[0]?.[0]), 6);
    expect(sampled.curve[0]?.y).toBeCloseTo(Number(curve[0]?.[1]), 6);
    expect(sampled.curve.at(-1)?.x).toBeCloseTo(Number(curve.at(-1)?.[0]), 5);
    const normals = csvRows(`${root}/historical/ISS031-E-123071_lrg_normals_vectors.csv`);
    expect(sampled.lines[0]?.nx).toBeCloseTo(Number(normals[0]?.[6]), 5);
    expect(sampled.lines[0]?.ny).toBeCloseTo(Number(normals[0]?.[7]), 5);
    expect(sampled.lines[0]?.yB).toBeCloseTo(960, 4);
    const curvature = curvatureOf(HISTORICAL_MODEL, 1440, 960, 300, 0.6);
    const archived = csvRows(`${root}/historical/ISS031-E-123071_lrg_curvature.csv`);
    expect(curvature[0]?.x).toBeCloseTo(Number(archived[0]?.[1]), 4);
    expect(curvature[0]?.kappa).toBeCloseTo(1 / HISTORICAL_CIRCLE.r, 12);
    expect(curvature[0]?.evoluteX).toBeCloseTo(HISTORICAL_CIRCLE.cx, 6);
    const uv = uvGrid(HISTORICAL_MODEL, 1440, 960);
    const archivedUv = csvRows(`${root}/historical/ISS031-E-123071_lrg_uv_grid_points.csv`);
    expect(uv.length).toBe(archivedUv.length);
    expect(uv[0]?.y).toBeCloseTo(Number(archivedUv[0]?.[4]), 4);
    const refit = fitCircle(sampled.curve);
    expect(refit.model.cx).toBeCloseTo(HISTORICAL_CIRCLE.cx, 6);
    expect(refit.model.r).toBeCloseTo(HISTORICAL_CIRCLE.r, 6);
    expect(refit.resid.reduce((sum, value) => sum + value, 0) / refit.resid.length).toBeLessThan(1e-6);
  });

  it("recovers a known parabola and does not transfer landmarks onto the EOL frame", () => {
    const points = [0, 200, 400, 700, 1000, 1400].map((x) => ({ x, y: 0.00002 * x * x + 0.01 * x + 40 }));
    const fit = fitParabola(points);
    expect(fit.model.a).toBeCloseTo(0.00002, 8);
    expect(fit.resid.every((value) => value < 1e-6)).toBe(true);
    expect(canTransferLandmarks()).toBe(false);
    const verdict = registrationVerdict();
    expect(verdict.transfer).toBe(false);
    expect(verdict.historical).toEqual({ width: 1440, height: 960 });
    expect(verdict.nasa).toEqual({ width: 4288, height: 2848 });
  });

  it("opens on the deformation presentation without a disc or a gravitational ray", () => {
    const plate = buildFingerPlate(controlSet("control_points.csv").points);
    expect(plate).not.toBeNull();
    expect(plate?.fabric.requestedLonStep).toBe(0.5);
    expect(OPENING.fabricOpacity).toBeCloseTo(0.58);
    expect(OPENING.metric).toBe("wgs84");
    expect(OPENING.glyphColor).toBe("#d1242f");
    expect(plate?.tissot.metric).toBe("wgs84");
    expect(plate?.tissot.samples.length).toBeGreaterThan(8);
    expect(plate?.extent).toBe("supported");
    expect(plate?.warning).toBeNull();
    expect(plate?.extrapolatedGlyphs).toEqual([]);
    expect(plate?.support.image).not.toEqual(imageHull(1440, 960));
    expect(pointInPoly({ x: 720, y: 40 }, plate!.support.image)).toBe(false);
    expect(plate?.fabric.patches.every((patch) => patch.status !== "extrapolated" && patch.status !== "outside")).toBe(true);
    expect(plate?.fabric.patches.every((patch) => patch.pts.every((pt) => pt.y > 200))).toBe(true);
    expect(plate?.tissot.samples.every((sample) => inSupport(sample, plate.support))).toBe(true);
    expect(SUPPORT_NOTE).toMatch(/not that hull/i);
    const frame = buildFingerPlate(controlSet("control_points.csv").points, { extent: "frame" });
    expect(frame?.warning).toBe(FRAME_WARNING);
    expect(frame?.fabric.patches.some((patch) => patch.status === "extrapolated")).toBe(true);
    expect(frame?.fabric.patches.filter((patch) => patch.status === "valid").every((patch) => {
      const c = patch.pts.reduce((acc, pt) => ({ x: acc.x + pt.x, y: acc.y + pt.y }), { x: 0, y: 0 });
      return pointInPoly({ x: c.x / patch.pts.length, y: c.y / patch.pts.length }, frame!.support.image);
    })).toBe(true);
    expect(frame?.extrapolatedGlyphs.every((sample) => !inSupport(sample, frame.support))).toBe(true);
    expect(RESERVED_MODEL.vacuum.status).toBe("reserved");
    expect(RESERVED_MODEL.atmosphericGrin.status).toBe("reserved");
    expect(RESERVED_MODEL.xprimeray.predicted).toEqual([]);
    const identity = familyModel("rectilinear", 1440, 960);
    expect(isIdentityModel(identity)).toBe(true);
    const moved = analyticalLandmarks(controlSet("control_points.csv").points, identity, true);
    expect(moved[0]).toEqual(controlSet("control_points.csv").points[0]);
    const stored = { x: 700, y: 500 };
    expect(analyticalLandmarks([{ ...controlSet("control_points.csv").points[0]!, x: stored.x, y: stored.y }], identity, false)[0]).toMatchObject(stored);
    const barrel = familyModel("barrel", 1440, 960);
    const aligned = mappingReport(barrel, 1440, 960, 7);
    expect(aligned.invertible).toBe(true);
    expect(aligned.maxRoundtripPx).toBeLessThan(0.2);
    const folded = familyModel("barrel", 1440, 960);
    folded.brown.k1 = -2.4;
    expect(mappingReport(folded, 1440, 960, 7).invertible).toBe(false);
  });

  it("does not touch the Apollo historical baseline", () => {
    expect(HISTORICAL_LOO_KM).toBe(418.8);
    expect(HISTORICAL_POINTS).toHaveLength(17);
    expect(HISTORICAL_POINTS[0]?.name).toBe("Puntland-E_Vestige");
  });
});
