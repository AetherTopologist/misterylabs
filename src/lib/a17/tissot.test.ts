import { describe, expect, it } from "vitest";
import { analyzeJacobian, angularCircleRadii, buildTissot, metricCircleRadii, metricJacobian, referenceRadii, singularFrame, WGS84_A } from "./tissot";
import { fitBidir } from "./kernel";
import { weaveFabric } from "./fabric";
import { HISTORICAL_POINTS } from "./presets";

const close = (value: number, expected: number, tol = 1e-6) => expect(Math.abs(value - expected)).toBeLessThan(tol);

describe("Tissot indicatrix", () => {
  it("recovers identity, uniform scale, rotation, anisotropic scale, shear, and reflection", () => {
    const identity = singularFrame({ a: 1, b: 0, c: 0, d: 1 });
    close(identity.sigmaMax, 1);
    close(identity.sigmaMin, 1);
    close(identity.det, 1);

    const scaled = singularFrame({ a: 3, b: 0, c: 0, d: 3 });
    close(scaled.sigmaMax, 3);
    close(scaled.sigmaMin, 3);
    close(scaled.det, 9);

    const theta = 0.7;
    const rotation = singularFrame({
      a: Math.cos(theta),
      b: -Math.sin(theta),
      c: Math.sin(theta),
      d: Math.cos(theta),
    });
    close(rotation.sigmaMax, 1);
    close(rotation.sigmaMin, 1);
    close(rotation.det, 1);

    const stretch = singularFrame({ a: 4, b: 0, c: 0, d: 2 });
    close(stretch.sigmaMax, 4);
    close(stretch.sigmaMin, 2);
    close(stretch.det, 8);
    close(stretch.majorX, 1, 1e-9);
    close(stretch.majorY, 0, 1e-9);

    const shear = singularFrame({ a: 1, b: 0.5, c: 0, d: 1 });
    close(shear.sigmaMax * shear.sigmaMin, Math.abs(shear.det));
    close(shear.det, 1);
    expect(shear.sigmaMax).toBeGreaterThan(shear.sigmaMin);

    const mirror = singularFrame({ a: 2, b: 0, c: 0, d: -3 });
    close(mirror.sigmaMax, 3);
    close(mirror.sigmaMin, 2);
    close(mirror.det, -6);
    const reflected = analyzeJacobian({ a: 2, b: 0, c: 0, d: -3 }, 0, "raw", 1e-8, 1);
    expect(reflected?.orientation).toBe("reversed");
    expect(reflected?.areaScale).toBeCloseTo(6);
  });

  it("marks a near-singular Jacobian without treating a mere reflection as singular", () => {
    const pinched = analyzeJacobian({ a: 5, b: 0, c: 0, d: 1e-9 }, 20, "raw", 1e-4, -1);
    expect(pinched?.orientation).toBe("singular");
    const northUp = analyzeJacobian({ a: 23, b: 0, c: 0, d: -20 }, 10, "raw", 1e-4, -1);
    expect(northUp?.orientation).toBe("expected");
    expect(northUp?.signedDet).toBeLessThan(0);
    expect(northUp?.areaScale).toBeCloseTo(460);
  });

  it("recovers a near-singular value without cancelling the small axis", () => {
    const eps = 1e-12;
    const pinched = singularFrame({ a: 1, b: 0, c: 0, d: eps });
    expect(Math.abs(pinched.sigmaMax - 1)).toBeLessThan(1e-9);
    expect(Math.abs(pinched.sigmaMin - eps) / eps).toBeLessThan(1e-6);
    expect(Math.abs(pinched.majorX - 1)).toBeLessThan(1e-8);
    const scale = 1e8;
    const theta = 0.45;
    const tiny = 1e-9;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const rotated = singularFrame({
      a: scale * c,
      b: -scale * tiny * s,
      c: scale * s,
      d: scale * tiny * c,
    });
    expect(Math.abs(rotated.sigmaMax - scale) / scale).toBeLessThan(1e-8);
    expect(Math.abs(rotated.sigmaMin - scale * tiny) / (scale * tiny)).toBeLessThan(1e-6);
    expect(Math.abs(Math.atan2(rotated.majorY, rotated.majorX) - theta)).toBeLessThan(1e-6);
    const down = 1e-6;
    const shrunk = singularFrame({
      a: down * scale * c,
      b: -down * scale * tiny * s,
      c: down * scale * s,
      d: down * scale * tiny * c,
    });
    expect(Math.abs(Math.atan2(shrunk.majorY, shrunk.majorX) - theta)).toBeLessThan(1e-5);
  });

  it("treats diag(cos latitude, -1) as a locally isotropic metric chart, not plate carrée", () => {
    const lat = 60;
    const radius = WGS84_A;
    const raw = {
      a: radius * Math.cos((lat * Math.PI) / 180) * (Math.PI / 180),
      b: 0,
      c: 0,
      d: -radius * (Math.PI / 180),
    };
    const degree = analyzeJacobian(raw, lat, "raw", 1e-12, -1);
    expect(degree!.anisotropy).toBeCloseTo(2, 6);
    const metric = analyzeJacobian(raw, lat, "sphere", 1e-18, -1, radius);
    expect(metric!.anisotropy).toBeCloseTo(1, 6);
    expect(metric!.sigmaMax).toBeCloseTo(1, 6);
    expect(metric!.sigmaMin).toBeCloseTo(1, 6);
    expect(metric!.orientation).toBe("expected");
    expect(metricJacobian(raw, lat, "sphere", radius)).not.toBeNull();
  });

  it("gives equirectangular equal angular scales and sphere anisotropy 2 at 60°", () => {
    const lat = 60;
    const radius = WGS84_A;
    const plateCarree = {
      a: radius * (Math.PI / 180),
      b: 0,
      c: 0,
      d: -radius * (Math.PI / 180),
    };
    const degree = analyzeJacobian(plateCarree, lat, "raw", 1e-12, -1)!;
    expect(degree.anisotropy).toBeCloseTo(1, 8);
    const metric = analyzeJacobian(plateCarree, lat, "sphere", 1e-18, -1, radius)!;
    expect(metric.anisotropy).toBeCloseTo(2, 6);
    expect(metric.orientation).toBe("expected");
  });

  it("gives WGS84 a shorter meridional radius than the prime vertical", () => {
    const equator = referenceRadii(0, "wgs84");
    expect(equator).not.toBeNull();
    expect(equator!.north).toBeLessThan(equator!.east);
    expect(equator!.east).toBeCloseTo(WGS84_A, 3);
    const sphere = referenceRadii(0, "sphere");
    expect(sphere!.east).toBeCloseTo(sphere!.north);
    expect(referenceRadii(90, "sphere")).toBeNull();
  });

  it("compares angular-degree circles and metric circles with the differential ellipse", () => {
    const linear = (lon: number, lat: number) => ({ x: 4 * lon, y: -2 * lat });
    const small = angularCircleRadii(linear, 20, 10, 0.05);
    expect(small.kind).toBe("angular-degrees");
    expect(small.major).toBeCloseTo(0.2, 6);
    expect(small.minor).toBeCloseTo(0.1, 6);
    const predicted = analyzeJacobian({ a: 4, b: 0, c: 0, d: -2 }, 10, "raw", 1e-9, -1)!;
    expect(small.major).toBeCloseTo(predicted.sigmaMax * 0.05, 5);
    expect(small.minor).toBeCloseTo(predicted.sigmaMin * 0.05, 5);
    const quadratic = (lon: number, lat: number) => ({ x: lon, y: lat + 0.25 * lat * lat });
    const tiny = angularCircleRadii(quadratic, 0, 0, 0.01);
    const local = analyzeJacobian({ a: 1, b: 0, c: 0, d: 1 }, 0, "raw", 1e-12, 1)!;
    expect(tiny.kind).toBe("angular-degrees");
    expect(tiny.major).toBeCloseTo(local.sigmaMax * 0.01, 3);
    const wide = angularCircleRadii(quadratic, 0, 0, 2);
    expect(Math.abs(wide.major - local.sigmaMax * 2)).toBeGreaterThan(0.2);

    const radius = WGS84_A;
    const metersPerDeg = radius * (Math.PI / 180);
    const equirectangular = (lon: number, lat: number) => ({
      x: metersPerDeg * lon,
      y: -metersPerDeg * lat,
    });
    const ground = metricCircleRadii(equirectangular, 0, 60, 1000, radius);
    expect(ground.kind).toBe("metric-meters");
    expect(ground.major / ground.minor).toBeCloseTo(2, 2);
  });

  it("matches the fabric on a global reflection and on a local reversal", () => {
    const northUp = [
      { lon: 0, lat: 0 },
      { lon: 2, lat: 0 },
      { lon: 0, lat: 2 },
      { lon: 2, lat: 2 },
      { lon: 1, lat: 0.4 },
      { lon: 0.4, lat: 1.2 },
    ];
    const reflectedMap = fitBidir(
      northUp.map((p) => ({ x: 10 * p.lon, y: 10 * p.lat })),
      northUp,
      0.01,
    );
    const reflected = buildTissot({
      model: reflectedMap,
      metric: "raw",
      nodes: northUp,
      inside: () => true,
    });
    expect(reflected.chart).toBe("reflected");
    expect(reflected.samples.every((sample) => sample.orientation === "expected" && sample.signedDet > 0)).toBe(true);
    const fabricReflection = weaveFabric({
      at: (lon, lat) => ({ x: 10 * lon, y: 10 * lat, det: 100 }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 4,
      lat0: 0,
      lat1: 4,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabricReflection.orientation).toBe("reflected");
    expect(fabricReflection.patches.some((patch) => patch.status === "folded")).toBe(false);

    const fabricFold = weaveFabric({
      at: (lon, lat) => ({ x: 10 * lon, y: -10 * lat, det: lon >= 2 ? 1 : -1 }),
      safeHull: [],
      llHull: [],
      lon0: 0,
      lon1: 4,
      lat0: 0,
      lat1: 2,
      lonStep: 2,
      latStep: 2,
    });
    expect(fabricFold.orientation).toBe("expected");
    expect(fabricFold.patches.some((patch) => patch.status === "folded")).toBe(true);
    expect(fabricFold.patches.some((patch) => patch.status === "valid")).toBe(true);
    const kept = analyzeJacobian({ a: 10, b: 0, c: 0, d: -10 }, 0, "raw", 1e-6, -1)!;
    const flipped = analyzeJacobian({ a: 10, b: 0, c: 0, d: 10 }, 0, "raw", 1e-6, -1)!;
    expect(kept.orientation).toBe("expected");
    expect(flipped.orientation).toBe("reversed");
  });

  it("reads the historical plate as an expected, finite WGS84 indicatrix", () => {
    const model = fitBidir(
      HISTORICAL_POINTS.map((p) => ({ x: p.x, y: p.y })),
      HISTORICAL_POINTS.map((p) => ({ lon: p.lon, lat: p.lat })),
      0.01,
    );
    const field = buildTissot({
      model,
      metric: "wgs84",
      nodes: HISTORICAL_POINTS.map((p) => ({ lon: p.lon, lat: p.lat })),
      inside: () => true,
    });
    expect(field.samples).toHaveLength(17);
    expect(field.unit).toBe("px/m");
    for (const sample of field.samples) {
      expect(sample.orientation).toBe("expected");
      expect(sample.sigmaMax).toBeGreaterThan(0);
      expect(sample.sigmaMin).toBeGreaterThan(0);
      expect(sample.anisotropy).toBeGreaterThan(1);
      expect(sample.anisotropy).toBeLessThan(8);
      expect(sample.signedDet).toBeLessThan(0);
    }
    const raw = buildTissot({
      model,
      metric: "raw",
      nodes: [{ lon: HISTORICAL_POINTS[0]!.lon, lat: HISTORICAL_POINTS[0]!.lat }],
      inside: () => true,
    });
    expect(raw.samples[0]!.anisotropy).not.toBeCloseTo(field.samples[0]!.anisotropy, 2);
  });
});
