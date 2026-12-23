import { describe, expect, it } from "vitest";
import { monge } from "./kernel";
import { ellipsePoint } from "./tissot";
import {
  CALIBRATION_DEFAULTS,
  CALIBRATION_LIMIT,
  TODD_2007,
  ambiguityReport,
  checkerParity,
  coordinateStep,
  focalFromFov,
  fovFromFocal,
  graticule,
  groundTruth,
  imageMetric,
  metricDots,
  parameterJacobian,
  project,
  projectWorld,
  resolveCalibration,
  summarize,
  surfaceSample,
  compareCap,
  coordinateLattice,
  dotSampling,
  facesCamera,
  farToNear,
  geodesicDisk,
  imageEquivalence,
  materialRgb,
  panelLayout,
} from "./calibration";

const close = (value: number, expected: number, tol = 1e-9) => expect(Math.abs(value - expected)).toBeLessThan(tol);

const base = { ...CALIBRATION_DEFAULTS, compare: false };

describe("Monge calibration bench", () => {
  it("gives a plane zero curvature and matched caps opposing mean curvature", () => {
    const plane = groundTruth({ ...base, cap: "plane" }, 0.4, -0.2)!;
    close(plane.H, 0);
    close(plane.K, 0);
    close(plane.k1, 0);
    close(plane.k2, 0);
    close(plane.h, 0);

    const R = 2;
    const A = 1;
    const apex = groundTruth({ ...base, cap: "convex", radius: R, aperture: A }, 0, 0)!;
    close(apex.H, 1 / R, 1e-12);
    close(apex.K, 1 / (R * R), 1e-12);
    close(apex.k1, 1 / R, 1e-12);
    close(apex.k2, 1 / R, 1e-12);
    for (const [x, y] of [[0, 0], [0.45, -0.2], [0.9, 0.1]] as const) {
      const convex = groundTruth({ ...base, cap: "convex", radius: R, aperture: A }, x, y)!;
      const concave = groundTruth({ ...base, cap: "concave", radius: R, aperture: A }, x, y)!;
      close(convex.H, 1 / R, 1e-7);
      close(concave.H, -1 / R, 1e-7);
      close(convex.K, 1 / (R * R), 1e-7);
      close(concave.K, 1 / (R * R), 1e-7);
      close(convex.k1, 1 / R, 1e-7);
      close(convex.k2, 1 / R, 1e-7);
      close(concave.k1, -1 / R, 1e-7);
      close(concave.k2, -1 / R, 1e-7);
      close(convex.h, -concave.h, 1e-12);
    }
    expect(groundTruth({ ...base, cap: "convex" }, 0, 0)!.h).toBeGreaterThan(0);
    expect(groundTruth({ ...base, cap: "concave" }, 0, 0)!.h).toBeLessThan(0);
  });

  it("matches analytic derivatives of the spherical cap", () => {
    const sample = surfaceSample("convex", 0.3, -0.2, 2, 1)!;
    const eps = 1e-5;
    const h = (x: number, y: number) => surfaceSample("convex", x, y, 2, 1)!.h;
    close(sample.hx, (h(0.3 + eps, -0.2) - h(0.3 - eps, -0.2)) / (2 * eps), 1e-7);
    close(sample.hy, (h(0.3, -0.2 + eps) - h(0.3, -0.2 - eps)) / (2 * eps), 1e-7);
    const curve = monge(sample.hx, sample.hy, sample.hxx, sample.hxy, sample.hyy, 1);
    close(curve.H, 0.5);
    close(curve.K, 0.25);
  });

  it("projects perspective and orthographic reference points analytically", () => {
    const R = 2;
    const A = 1;
    const x = 0.3;
    const y = -0.2;
    const h = surfaceSample("convex", x, y, R, A)!.h;
    const D = 6;
    const f = 4;
    const perspective = project({ ...base, cap: "convex", projection: "perspective", distance: D, focal: f, angleDeg: 0 }, x, y)!;
    close(perspective.u, f * x / (D - h), 1e-12);
    close(perspective.v, f * y / (D - h), 1e-12);

    const angle = 25 * Math.PI / 180;
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    const tilted = project({ ...base, cap: "convex", projection: "perspective", distance: D, focal: f, angleDeg: 25 }, x, y)!;
    const depth = D - y * s - h * c;
    close(tilted.u, f * x / depth, 1e-12);
    close(tilted.v, f * (y * c - h * s) / depth, 1e-12);

    const m = 0.67;
    const ortho = project({ ...base, cap: "convex", projection: "orthographic", magnification: m, angleDeg: 25, distance: 2 }, x, y)!;
    close(ortho.u, m * x, 1e-12);
    close(ortho.v, m * (y * c - h * s), 1e-12);
    const orthoFar = project({ ...base, cap: "convex", projection: "orthographic", magnification: m, angleDeg: 25, distance: 40 }, x, y)!;
    close(orthoFar.u, ortho.u, 1e-12);
    close(orthoFar.v, ortho.v, 1e-12);

    const rim = project({ ...base, cap: "concave", projection: "perspective", angleDeg: 0 }, A, 0)!;
    close(rim.u, f * A / D, 1e-12);
    close(rim.v, 0, 1e-12);
    expect(projectWorld({ ...base, projection: "perspective", distance: 0.2, focal: f }, 0, 0, 0.5).valid).toBe(false);
  });

  it("separates focal length from camera distance", () => {
    const cap = { ...base, cap: "convex" as const, projection: "perspective" as const, angleDeg: 0 };
    const near = project(cap, 0.4, 0.1)!;
    const doubleFocal = project({ ...cap, focal: cap.focal * 2 }, 0.4, 0.1)!;
    close(doubleFocal.u, near.u * 2, 1e-12);
    close(doubleFocal.v, near.v * 2, 1e-12);
    expect(fovFromFocal(cap.focal * 2)).toBeLessThan(fovFromFocal(cap.focal));
    expect(fovFromFocal(cap.focal)).toBeCloseTo(2 * Math.atan(1 / cap.focal) * 180 / Math.PI, 8);
    close(focalFromFov(fovFromFocal(cap.focal)), cap.focal, 1e-12);

    const plane = { ...cap, cap: "plane" as const };
    const planeNear = project(plane, 0.4, 0.1)!;
    const planeRatio = project({ ...plane, focal: plane.focal * 2, distance: plane.distance * 2 }, 0.4, 0.1)!;
    close(planeRatio.u, planeNear.u, 1e-12);
    close(planeRatio.v, planeNear.v, 1e-12);
    const capRatio = project({ ...cap, focal: cap.focal * 2, distance: cap.distance * 2 }, 0.4, 0.1)!;
    expect(Math.hypot(capRatio.u - near.u, capRatio.v - near.v)).toBeGreaterThan(1e-4);

    const ratio = (x: number, y: number) => {
      const a = project(cap, x, y)!;
      const b = project({ ...cap, distance: cap.distance * 2 }, x, y)!;
      return a.u / b.u;
    };
    expect(Math.abs(ratio(0.15, 0) - ratio(0.75, 0.2))).toBeGreaterThan(1e-4);
  });

  it("shows an ambiguity that is real and not universal", () => {
    const report = ambiguityReport(base);
    close(report.axisOrthographic, 0, 1e-12);
    expect(report.axisPerspective).toBeGreaterThan(1e-3);
    expect(report.farPerspective).toBeGreaterThan(0);
    expect(report.farPerspective).toBeLessThan(report.axisPerspective * 0.2);
    expect(report.tiltedOrthographic).toBeGreaterThan(1e-3);
    const onAxis = project({ ...base, cap: "convex", projection: "orthographic", angleDeg: 0 }, 0.4, 0.2)!;
    const opposite = project({ ...base, cap: "concave", projection: "orthographic", angleDeg: 0 }, 0.4, 0.2)!;
    close(onAxis.u, opposite.u, 1e-12);
    close(onAxis.v, opposite.v, 1e-12);
    const perspA = project({ ...base, cap: "convex", projection: "perspective", angleDeg: 0 }, 0.4, 0.2)!;
    const perspB = project({ ...base, cap: "concave", projection: "perspective", angleDeg: 0 }, 0.4, 0.2)!;
    expect(Math.hypot(perspA.u - perspB.u, perspA.v - perspB.v)).toBeGreaterThan(1e-3);
  });

  it("keeps coordinate checkers distinct from metric dots, except on the plane", () => {
    const step = coordinateStep(1, 8);
    expect(checkerParity(-1 + step * 0.5, -1 + step * 0.5, 1, 8)).toBe(0);
    expect(checkerParity(-1 + step * 1.5, -1 + step * 0.5, 1, 8)).toBe(1);

    const sphereDots = metricDots({ ...base, cap: "convex", radius: 2, aperture: 1, density: 8 });
    const radial = sphereDots.filter((p) => Math.abs(p.y) < 1e-12 && p.x > 0).sort((a, b) => a.x - b.x)[0]!;
    const R = 2;
    const psiRim = Math.asin(1 / R);
    const arc = (2 * R * psiRim) / 8;
    close(R * Math.asin(radial.x / R), arc, 1e-12);
    expect(Math.abs(radial.x - step)).toBeGreaterThan(1e-3);

    const planeDots = metricDots({ ...base, cap: "plane", aperture: 1, density: 8 });
    expect(planeDots.some((p) => Math.abs(p.x - step) < 1e-12 && p.y === 0)).toBe(true);

    const parallel = graticule({ ...base, cap: "convex", radius: 2, aperture: 1, density: 8 }).find((line) => {
      const rho = Math.hypot(line[0]!.x, line[0]!.y);
      return rho > 0.05 && rho < 0.95 && Math.abs(Math.hypot(line[10]!.x, line[10]!.y) - rho) < 1e-9;
    })!;
    const rho = Math.hypot(parallel[0]!.x, parallel[0]!.y);
    expect(Math.abs(rho / 1 - Math.round(rho / step))).toBeGreaterThan(0.05);
  });

  it("registers the projection Jacobian and the indicatrix on the surface metric", () => {
    const spec = { ...base, cap: "convex" as const, projection: "perspective" as const, angleDeg: 18 };
    const x = 0.35;
    const y = -0.22;
    const jac = parameterJacobian(spec, x, y)!;
    const eps = 1e-6;
    const c0 = project(spec, x, y)!;
    const cx = project(spec, x + eps, y)!;
    const cy = project(spec, x, y + eps)!;
    close(jac.a, (cx.u - c0.u) / eps, 1e-6);
    close(jac.b, (cy.u - c0.u) / eps, 1e-6);
    close(jac.c, (cx.v - c0.v) / eps, 1e-6);
    close(jac.d, (cy.v - c0.v) / eps, 1e-6);

    const metric = imageMetric(spec, x, y)!;
    close(metric.sigmaMax * metric.sigmaMin, Math.abs(metric.det), 1e-9);
    const tip = ellipsePoint(metric, 1e-4, 0);
    expect(Math.hypot(tip.x, tip.y)).toBeCloseTo(metric.sigmaMax * 1e-4, 8);

    const apex = imageMetric({ ...base, cap: "convex", projection: "perspective", angleDeg: 0 }, 0, 0)!;
    close(apex.anisotropy, 1, 1e-9);
    expect(groundTruth({ ...base, cap: "convex" }, 0, 0)!.H).not.toBe(0);

    const tiltedPlane = imageMetric({ ...base, cap: "plane", projection: "orthographic", angleDeg: 40, magnification: 0.8 }, 0.2, 0.1)!;
    close(tiltedPlane.anisotropy, 1 / Math.cos(40 * Math.PI / 180), 1e-9);
    close(groundTruth({ ...base, cap: "plane" }, 0.2, 0.1)!.H, 0, 1e-12);

    const face = imageMetric({ ...base, cap: "plane", projection: "orthographic", angleDeg: 0, magnification: 0.8 }, 0, 0)!;
    close(face.sigmaMax, 0.8, 1e-12);
    close(face.sigmaMin, 0.8, 1e-12);
  });

  it("discloses the limit of the bench and refuses a radius inside the aperture", () => {
    const summary = summarize(base);
    expect(summary.cameraNote).toMatch(/Distance/);
    expect(summary.cameraNote).toMatch(/focal length/);
    expect(summary.ambiguityNote).toMatch(/not a universal identity/);
    expect(summary.textureNote).toMatch(/geodesic/);
    expect(CALIBRATION_LIMIT).toMatch(/does not reproduce/);
    expect(TODD_2007.doi).toBe("10.1167/7.12.9");
    const tight = resolveCalibration({ ...base, cap: "convex", radius: 0.4, aperture: 1 });
    expect(tight.effectiveRadius).toBeGreaterThan(1);
    expect(tight.radiusNote).toMatch(/Effective radius/);
  });

  it("paints far surfaces before near ones and drops back faces", () => {
    expect([1, 5, 3].sort((a, b) => farToNear(a, b))).toEqual([5, 3, 1]);
    expect(facesCamera({ ...base, cap: "plane", angleDeg: 0 }, 0.2, -0.1)).toBe(true);
    expect(facesCamera({ ...base, cap: "convex", angleDeg: 0 }, 0, 0)).toBe(true);
    expect(facesCamera({ ...base, cap: "convex", angleDeg: 70 }, 0, -0.92)).toBe(false);
    const summary = summarize(base);
    expect(summary.renderNote).toMatch(/far to near/);
    expect(summary.renderNote).toMatch(/not drawn through/);
  });

  it("uses one material, one coordinate layout, and an honest geodesic spacing", () => {
    expect(materialRgb()).toEqual(materialRgb());
    const lattice = coordinateLattice(1, 8);
    expect(lattice.length).toBeGreaterThan(10);
    expect(coordinateLattice(1, 8)).toEqual(lattice);
    for (const cap of ["convex", "concave", "plane"] as const) {
      for (const p of lattice) expect(checkerParity(p.x, p.y, 1, 8)).toBe(checkerParity(p.x, p.y, 1, 8));
      expect(groundTruth({ ...base, cap }, 0, 0)).not.toBeNull();
    }
    const dots = dotSampling({ ...base, cap: "convex", radius: 2, aperture: 1, density: 8 });
    expect(dots.note).toMatch(/approximate/i);
    expect(Math.abs(dots.circumferential - dots.radialStep)).toBeGreaterThan(1e-3);
    const disk = geodesicDisk({ ...base, cap: "convex", radius: 2, aperture: 1 }, 0, 0, 0.2)!;
    const rho = 2 * Math.sin(0.2 / 2);
    for (const p of disk) expect(Math.abs(Math.hypot(p.x, p.y) - rho)).toBeLessThan(1e-9);
    const tilted = { ...base, cap: "plane" as const, projection: "orthographic" as const, angleDeg: 40, magnification: 1 };
    const flat = geodesicDisk(tilted, 0, 0, 0.25)!;
    const center = project(tilted, 0, 0)!;
    let du = 0;
    let dv = 0;
    for (const p of flat) {
      const hit = project(tilted, p.x, p.y)!;
      du = Math.max(du, Math.abs(hit.u - center.u));
      dv = Math.max(dv, Math.abs(hit.v - center.v));
    }
    expect(du).toBeGreaterThan(dv * 1.05);
  });

  it("separates coordinate equivalence from pixel equivalence and can seat the plane beside a cap", () => {
    const ortho = imageEquivalence({ ...base, projection: "orthographic", angleDeg: 0 });
    expect(ortho.coordinatesMatch).toBe(true);
    expect(ortho.note).toMatch(/not pixel equivalence/i);
    const persp = imageEquivalence({ ...base, projection: "perspective", angleDeg: 0 });
    expect(persp.coordinatesMatch).toBe(false);
    expect(persp.coordinateSeparation).toBeGreaterThan(1e-3);
    const panels = panelLayout(800, 500, { ...base, cap: "convex", compare: true, compareWith: "plane" });
    expect(panels.map((p) => p.cap)).toEqual(["convex", "plane"]);
    const other = panelLayout(800, 500, { ...base, cap: "plane", compare: true, compareWith: "concave" });
    expect(other.map((p) => p.cap)).toEqual(["plane", "concave"]);
    expect(compareCap({ ...base, cap: "convex", compareWith: "opposing" })).toBe("concave");
  });
});
