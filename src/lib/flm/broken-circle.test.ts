import { describe, expect, it } from "vitest";
import { HISTORICAL_MODEL, sampleNormals } from "./limb";
import { HISTORICAL_CIRCLE } from "./provenance";
import {
  analyticLimbRadiusPx,
  circleCurvature,
  circleEvolute,
  clipInterval,
  conicToEllipse,
  ellipseCurvature,
  ellipseEvolute,
  ellipseOrthogonal,
  fitCurve,
  fitEllipse,
  geometricDistance,
  parabolaCurvature,
  projectConvexLimb,
} from "./broken-circle";

function ellipsePoints(cx: number, cy: number, a: number, b: number, theta: number, n = 48) {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n;
    const ex = a * Math.cos(t);
    const ey = b * Math.sin(t);
    return { x: cx + ex * cos - ey * sin, y: cy + ex * sin + ey * cos };
  });
}

describe("Broken Circle laboratory", () => {
  it("recovers a known ellipse and keeps orthogonal residual at the noise floor", () => {
    const points = ellipsePoints(400, 300, 180, 90, 0.4);
    const model = fitEllipse(points);
    expect(model).not.toBeNull();
    expect(model!.cx).toBeCloseTo(400, 2);
    expect(model!.cy).toBeCloseTo(300, 2);
    expect(model!.a).toBeCloseTo(180, 1);
    expect(model!.b).toBeCloseTo(90, 1);
    expect(points.every((point) => ellipseOrthogonal(point, model!) < 1e-3)).toBe(true);
    const evolute = ellipseEvolute(model!, 16);
    expect(evolute.length).toBe(16);
    expect(evolute.some((point) => Math.hypot(point.x - model!.cx, point.y - model!.cy) > 10)).toBe(true);
  });

  it("fits circle, ellipse, and parabola to one sample set and reports uncertainty", () => {
    const points = ellipsePoints(400, 300, 180, 90, 0.2, 36);
    const circle = fitCurve("circle", points);
    const ellipse = fitCurve("ellipse", points);
    const parabola = fitCurve("parabola", points);
    expect(circle?.orthogonal.count).toBe(36);
    expect(ellipse?.orthogonal.count).toBe(36);
    expect(parabola?.orthogonal.count).toBe(36);
    expect(ellipse?.orthogonal.rms).toBeLessThan(1e-2);
    expect(ellipse?.parameters.find((item) => item.name === "a")?.bootstrapStd).toBeLessThan(1);
    const arc = Array.from({ length: 24 }, (_, i) => {
      const x = 40 + i * 20;
      return { x, y: 0.00015 * x * x - 0.05 * x + 80 };
    });
    const arcFit = fitCurve("parabola", arc);
    expect(arcFit?.orthogonal.rms).toBeLessThan(1e-4);
    expect(arcFit?.parameters.find((item) => item.name === "a")?.sensitivity).toBeGreaterThan(0);
    expect(clipInterval(arc, 100, 200).every((point) => point.x >= 100 && point.x <= 200)).toBe(true);
  });

  it("shows a convex sphere's silhouette without inferring concavity", () => {
    const bare = projectConvexLimb({
      radiusKm: 6371,
      altitudeKm: 20000,
      focalPx: 700,
      tiltDeg: 0,
      yawDeg: 0,
      k1: 0,
      width: 1440,
      height: 960,
      count: 72,
    });
    expect(bare.concavity).toBe("not-inferred");
    expect(bare.physicalCurvaturePerKm).toBeCloseTo(1 / 6371, 12);
    const circle = fitCurve("circle", bare.points);
    expect(circle?.orthogonal.rms).toBeLessThan(0.05);
    expect(circle?.parameters.find((item) => item.name === "r")?.value).toBeCloseTo(bare.apparentRadiusPx, 0);
    const tilted = projectConvexLimb({ ...{
      radiusKm: 6371, altitudeKm: 20000, focalPx: 700, tiltDeg: 28, yawDeg: 0, k1: 0, width: 1440, height: 960, count: 96,
    } });
    const oval = fitEllipse(tilted.points);
    expect(oval).not.toBeNull();
    expect(oval!.a / oval!.b).toBeGreaterThan(1.02);
    const bent = projectConvexLimb({
      radiusKm: 6371, altitudeKm: 20000, focalPx: 700, tiltDeg: 0, yawDeg: 0, k1: -0.25, width: 1440, height: 960, count: 72,
    });
    expect(bent.physicalCurvaturePerKm).toBe(bare.physicalCurvaturePerKm);
    const bentCircle = fitCurve("circle", bent.points);
    expect(Math.abs((bentCircle?.parameters.find((item) => item.name === "r")?.value ?? 0) - bare.apparentRadiusPx)).toBeGreaterThan(1);
    expect(conicToEllipse(1, 0, 1, 0, 0, -1)?.a).toBeCloseTo(1, 6);
  });

  it("scores one sample set with orthogonal distance and does not replace a failed ellipse", () => {
    const points = ellipsePoints(400, 300, 180, 90, 0.2, 36);
    const fits = (["circle", "ellipse", "parabola"] as const).map((kind) => fitCurve(kind, points, 8));
    expect(fits.every((fit) => fit.sampleCount === 36 && fit.substituted === false)).toBe(true);
    expect(fits.every((fit) => fit.status === "converged" && fit.orthogonal)).toBe(true);
    const parabola = { a: 0.001, b: 0.4, c: 10 };
    const off = { x: 100, y: 80 };
    const vertical = Math.abs(off.y - (parabola.a * off.x * off.x + parabola.b * off.x + parabola.c));
    const orthogonal = geometricDistance("parabola", off, parabola);
    expect(Math.abs(orthogonal - vertical)).toBeGreaterThan(1);
    const line = Array.from({ length: 12 }, (_, i) => ({ x: 20 + i * 15, y: 40 }));
    const failed = fitCurve("ellipse", line, 4);
    const circle = fitCurve("circle", line, 4);
    expect(failed.status).toBe("failed");
    expect(failed.parameters).toEqual([]);
    expect(failed.substituted).toBe(false);
    expect(failed.reason.toLowerCase()).toContain("not substituted");
    expect(failed.reason).not.toContain(String(circle.parameters.find((item) => item.name === "r")?.value ?? "unused"));
    expect(failed.bootstrapFailureFraction).toBe(1);
  });

  it("matches analytic curvature and evolute fixtures", () => {
    const ellipse = { mode: "ellipse" as const, cx: 0, cy: 0, a: 180, b: 90, theta: 0 };
    expect(ellipseCurvature(ellipse, 0)).toBeCloseTo(180 / (90 * 90), 12);
    expect(ellipseCurvature(ellipse, Math.PI / 2)).toBeCloseTo(90 / (180 * 180), 12);
    const evolute = ellipseEvolute(ellipse, 4);
    expect(evolute[0]?.x).toBeCloseTo((180 * 180 - 90 * 90) / 180, 8);
    expect(evolute[0]?.y).toBeCloseTo(0, 8);
    expect(evolute[1]?.y).toBeCloseTo((90 * 90 - 180 * 180) / 90, 8);
    expect(circleCurvature(8022.75828772462)).toBeCloseTo(1 / 8022.75828772462, 15);
    expect(circleEvolute({ mode: "circle", cx: 37.59, cy: 8078.97, r: 8022.76 })).toEqual({ x: 37.59, y: 8078.97 });
    expect(parabolaCurvature({ mode: "parabola", a: 0.002, b: 0, c: 0 }, 0)).toBeCloseTo(0.004, 12);
  });

  it("keeps archived curve samples distinct from the missing detector residual", () => {
    const curve = sampleNormals(HISTORICAL_MODEL, 1440, 960, 36).curve;
    const fit = fitCurve("circle", curve, 4);
    expect(fit.status).toBe("converged");
    expect(fit.orthogonal?.rms).toBeLessThan(1e-4);
    expect(fit.orthogonal?.rms).not.toBeCloseTo(HISTORICAL_CIRCLE.residMeanPx, 2);
    expect(fit.bootstrapDraws).toBe(4);
    expect(fit.bootstrapFailureFraction).toBeGreaterThanOrEqual(0);
    expect(fit.bootstrapFailureFraction).toBeLessThan(1);
  });

  it("validates the on-axis pinhole silhouette and separates altitude from center distance", () => {
    const rig = {
      radiusKm: 6371,
      altitudeKm: 20000,
      focalPx: 700,
      tiltDeg: 0,
      yawDeg: 0,
      k1: 0,
      width: 1440,
      height: 960,
      count: 64,
    };
    const bare = projectConvexLimb(rig);
    expect(bare.onAxis).toBe(true);
    expect(bare.altitudeKm).toBe(20000);
    expect(bare.centerDistanceKm).toBe(6371 + 20000);
    expect(bare.centerDistanceKm).not.toBe(bare.altitudeKm);
    const radius = analyticLimbRadiusPx(rig);
    expect(bare.apparentRadiusPx).toBeCloseTo(radius, 8);
    expect(bare.points).toHaveLength(64);
    for (const point of bare.points) {
      expect(Math.hypot(point.x - 720, point.y - 480)).toBeCloseTo(radius, 4);
    }
  });
});
