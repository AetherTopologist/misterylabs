import { describe, expect, it } from "vitest";
import { clipInterval, conicToEllipse, ellipseEvolute, ellipseOrthogonal, fitCurve, fitEllipse, projectConvexLimb } from "./broken-circle";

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
});
