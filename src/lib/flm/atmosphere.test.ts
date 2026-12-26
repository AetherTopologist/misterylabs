import { describe, expect, it } from "vitest";
import { controlSet } from "./datasets";
import { cameraFrame, catalogSpec, projectLonLat } from "./vacuum";
import {
  atmosphereVerdict,
  cartesianMedium,
  convergenceSweep,
  fullDisplacement,
  grinProvider,
  integrateArc,
  lockedCameras,
  measureReversal,
  mediumFromProfile,
  pixelSpan,
  projectGrin,
  referenceProfile,
  scoreAtmosphere,
  sphereMomentum,
  traceToSurface,
  wgs84Audit,
  type Profile,
} from "./atmosphere";
import { SPHERE_R_M } from "./vacuum";

function unit(v: { x: number; y: number; z: number }) {
  const n = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / n, y: v.y / n, z: v.z / n };
}

describe("atmospheric lens", () => {
  it("matches the analytic bend of a constant index gradient", () => {
    const n0 = 1.0003;
    const g = 1e-5;
    const arc = 10000;
    const fine = integrateArc({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, cartesianMedium(n0, { x: 0, y: 0, z: g }), arc, { tolM: 0.05, maxStepM: 200 });
    const coarse = integrateArc({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, cartesianMedium(n0, { x: 0, y: 0, z: g }), arc, { tolM: 20, maxStepM: 5000 });
    const z = (Math.sqrt(n0 * n0 + g * g * arc * arc) - n0) / g;
    const x = (n0 / g) * Math.log((g * arc + Math.sqrt(n0 * n0 + g * g * arc * arc)) / n0);
    expect(Math.abs(fine.position.z - z)).toBeLessThan(0.5);
    expect(Math.abs(fine.position.x - x)).toBeLessThan(0.5);
    expect(Math.abs(fine.position.z - z)).toBeLessThan(Math.abs(coarse.position.z - z) + 0.5);
    expect(coarse.steps).toBeLessThan(fine.steps);
    expect(fine.steps).toBeGreaterThan(4);
  });

  it("keeps a uniform index straight and reproduces the vacuum plate", () => {
    const spec = catalogSpec();
    const mark = controlSet("control_points.csv").points[0]!;
    const vacuum = projectLonLat(mark.lon, mark.lat, 0, spec);
    const straight = projectGrin(mark.lon, mark.lat, 0, spec, { kind: "vacuum" }, { tolM: 4, maxStepM: 8000 });
    const uniform = projectGrin(mark.lon, mark.lat, 0, spec, { kind: "uniform", n: 1.0003 }, { tolM: 4, maxStepM: 8000 });
    expect(straight.visible).toBe(true);
    expect(straight.u).toBeCloseTo(vacuum.u, 1);
    expect(straight.v).toBeCloseTo(vacuum.v, 1);
    expect(straight.displacementPx).toBeLessThan(0.05);
    expect(uniform.visible).toBe(true);
    expect(uniform.displacementPx).toBeLessThan(0.05);
    expect(uniform.rayBendRad).toBeLessThan(1e-6);
    const distorted = { ...spec, k1: 0.12 };
    const withLens = projectGrin(mark.lon, mark.lat, 0, distorted, { kind: "vacuum" }, { tolM: 4, maxStepM: 8000 });
    const lensVacuum = projectLonLat(mark.lon, mark.lat, 0, distorted);
    expect(withLens.u).toBeCloseTo(lensVacuum.u, 1);
  });

  it("conserves optical angular momentum and reverses", () => {
    const profile = referenceProfile("sphere");
    const origin = { x: SPHERE_R_M + 380000, y: 0, z: 20000 };
    const target = { x: SPHERE_R_M * Math.cos(0.35), y: SPHERE_R_M * Math.sin(0.35), z: 0 };
    const direction = unit({ x: target.x - origin.x, y: target.y - origin.y, z: target.z - origin.z });
    const forward = traceToSurface(origin, direction, profile, { tolM: 2, maxStepM: 4000 });
    expect(forward.status).toBe("converged");
    expect(forward.invariantDrift).toBeLessThan(1e-4);
    expect(forward.invariantAbsoluteM).toBeLessThan(1e-4 * (SPHERE_R_M + 400000));
    const back = integrateArc(
      forward.hit!,
      { x: -forward.endDirection.x, y: -forward.endDirection.y, z: -forward.endDirection.z },
      mediumFromProfile(profile),
      forward.arcM,
      { tolM: 2, maxStepM: 4000 },
    );
    const miss = Math.hypot(back.position.x - origin.x, back.position.y - origin.y, back.position.z - origin.z);
    expect(miss).toBeLessThan(1);
    const sky = traceToSurface(cameraFrame(catalogSpec()).origin, cameraFrame(catalogSpec()).up, referenceProfile(), { tolM: 20, maxStepM: 20000 });
    expect(sky.status).toBe("missed");
    const table: Profile = {
      kind: "table",
      datum: "wgs84",
      knots: [{ heightM: 0, n: 1.00028 }, { heightM: 8000, n: 1.0001 }, { heightM: 60000, n: 1 }],
    };
    const tabulated = projectGrin(controlSet("control_points.csv").points[0]!.lon, controlSet("control_points.csv").points[0]!.lat, 0, catalogSpec(), table, { tolM: 5, maxStepM: 6000 });
    expect(tabulated.visible).toBe(true);
    expect(tabulated.displacementPx).toBeGreaterThan(0);
    expect(tabulated.displacementPx).toBeLessThan(2);
  });

  it("does not let the reference atmosphere explain the landmark residual", () => {
    const points = controlSet("control_points.csv").points.map((point) => ({ ...point }));
    const cameras = lockedCameras(points);
    expect(cameras.map((camera) => camera.id)).toEqual(["catalog-only", "pose-only", "pose-plus-focal", "extended-camera"]);
    const held = cameras[0]!.withheld.join("|");
    expect(cameras.every((camera) => camera.withheld.join("|") === held)).toBe(true);
    const catalog = cameras[0]!;
    const before = JSON.stringify(catalog.spec);
    const vacuum = scoreAtmosphere(points, catalog.spec, { kind: "vacuum" }, catalog.withheld, "vacuum", catalog.id);
    const reference = scoreAtmosphere(points, catalog.spec, referenceProfile(), catalog.withheld, "reference", catalog.id);
    expect(JSON.stringify(catalog.spec)).toBe(before);
    expect(reference.n0Units).toBe(280);
    expect(vacuum.trainRms).toBeCloseTo(226.8, 0);
    expect(reference.maxShiftPx).toBeLessThan(1);
    expect(reference.meanRayBendArcsec).toBeGreaterThan(200);
    expect(reference.meanBendArcsec).toBeLessThan(30);
    expect(atmosphereVerdict(reference)).toContain("does not explain");
    expect(grinProvider(catalog.spec, referenceProfile()).kind).toBe("grin");
  });

  it("resolves the reference image shift to better than a hundredth of a pixel", () => {
    const points = controlSet("control_points.csv").points.map((point) => ({ ...point }));
    const spec = catalogSpec();
    const mark = points[3]!;
    const rows = convergenceSweep(mark.lon, mark.lat, spec.elevationM, spec, referenceProfile(), [
      { tolM: 8, maxStepM: 5000, endpointM: 8 },
      { tolM: 0.25, maxStepM: 500, endpointM: 0.5 },
    ]);
    expect(rows.every((row) => row.status === "converged" && row.endpointM < 1)).toBe(true);
    const uncertainty = pixelSpan(rows);
    expect(uncertainty).toBeLessThan(0.01);
    const reversal = measureReversal(spec, referenceProfile(), mark.lon, mark.lat);
    expect(reversal!.positionM).toBeLessThan(1);
    expect(reversal!.imagePx).toBeLessThan(0.01);
    expect(Number.isFinite(reversal!.relativeDrift)).toBe(true);
    expect(Number.isFinite(reversal!.absoluteDriftM)).toBe(true);
    const spin = sphereMomentum();
    expect(spin.status).toBe("converged");
    expect(spin.relative).toBeLessThan(1e-4);
    expect(spin.absoluteM).toBeLessThan(1e-4 * (SPHERE_R_M + 400000));
    const audit = wgs84Audit();
    expect(Math.abs(audit.heightErrorM)).toBeLessThan(1e-4);
    expect(audit.nSurface).toBeCloseTo(1.00028, 8);
    expect(audit.dndhSurface).toBeCloseTo(-280e-6 / 8000, 12);
    expect(audit.gradientUp).toBeCloseTo(-1, 6);
    expect(audit.upVersusRadius).toBeLessThan(0.999999);
    const cameras = lockedCameras(points);
    const held = cameras[0]!.withheld.join("|");
    expect(cameras.every((camera) => camera.withheld.join("|") === held)).toBe(true);
    const score = scoreAtmosphere(points, spec, referenceProfile(), cameras[0]!.withheld, "reference", "catalog-only");
    const ledger = fullDisplacement(score, uncertainty);
    expect(ledger.parametersFitted).toBe(false);
    expect(ledger.seal).toContain("No physical concavity");
    expect(ledger.rows[0]!.du).toBe(score.rows[0]!.du);
    expect(ledger.uncertaintyPx).toBeLessThan(0.01);
  });
});
