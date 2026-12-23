import { describe, expect, it } from "vitest";
import { analyzeJacobian, buildTissot, finiteCircleRadii, metricJacobian, referenceRadii, singularFrame, WGS84_A } from "./tissot";
import { fitBidir } from "./kernel";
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

  it("keeps degree-space anisotropy and removes it on the sphere", () => {
    const lat = 60;
    const radius = WGS84_A;
    const raw = {
      a: radius * Math.cos(lat * Math.PI / 180) * Math.PI / 180,
      b: 0,
      c: 0,
      d: -radius * Math.PI / 180,
    };
    const degree = analyzeJacobian(raw, lat, "raw", 1e-12, -1);
    expect(degree!.anisotropy).toBeCloseTo(2, 6);
    const metric = analyzeJacobian(raw, lat, "sphere", 1e-18, -1, radius);
    expect(metric!.anisotropy).toBeCloseTo(1, 6);
    expect(metric!.sigmaMax).toBeCloseTo(1, 6);
    expect(metric!.sigmaMin).toBeCloseTo(1, 6);
    expect(metric!.orientation).toBe("expected");
    const jacobian = metricJacobian(raw, lat, "sphere", radius);
    expect(jacobian).not.toBeNull();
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

  it("matches a finite circle when the map is linear and diverges when it is not", () => {
    const linear = (lon: number, lat: number) => ({ x: 4 * lon, y: -2 * lat });
    const small = finiteCircleRadii(linear, 20, 10, 0.05);
    expect(small.major).toBeCloseTo(0.2, 6);
    expect(small.minor).toBeCloseTo(0.1, 6);
    const predicted = analyzeJacobian({ a: 4, b: 0, c: 0, d: -2 }, 10, "raw", 1e-9, -1)!;
    expect(small.major).toBeCloseTo(predicted.sigmaMax * 0.05, 5);
    expect(small.minor).toBeCloseTo(predicted.sigmaMin * 0.05, 5);
    const quadratic = (lon: number, lat: number) => ({ x: lon, y: lat + 0.25 * lat * lat });
    const tiny = finiteCircleRadii(quadratic, 0, 0, 0.01);
    const local = analyzeJacobian({ a: 1, b: 0, c: 0, d: 1 }, 0, "raw", 1e-12, 1)!;
    expect(tiny.major).toBeCloseTo(local.sigmaMax * 0.01, 3);
    const wide = finiteCircleRadii(quadratic, 0, 0, 2);
    expect(Math.abs(wide.major - local.sigmaMax * 2)).toBeGreaterThan(0.2);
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
