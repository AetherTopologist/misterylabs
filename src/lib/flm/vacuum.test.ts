import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HISTORICAL_LOO_KM } from "../a17/provenance";
import { canTransferLandmarks } from "./registration";
import { controlSet } from "./datasets";
import {
  SPHERE_R_M,
  WGS84_A_M,
  assumedWorkingFocalPx,
  calibrateVacuum,
  cameraFrame,
  catalogSpec,
  ecefToGeodetic,
  geodeticToEcef,
  predictLandmarks,
  projectLonLat,
  projectionJacobian,
  sphericalToEcef,
  type Landmark,
  type VacuumSpec,
} from "./vacuum";

function grid(spec: VacuumSpec): Landmark[] {
  const points: Landmark[] = [];
  for (const lat of [41.6, 43, 44.4]) {
    for (const lon of [-81, -78.5, -76]) {
      const predicted = projectLonLat(lon, lat, spec.elevationM, spec);
      points.push({ name: `${lat},${lon}`, lon, lat, x: predicted.u, y: predicted.v });
    }
  }
  return points;
}

describe("vacuum observatory", () => {
  it("round-trips WGS84 and keeps the sphere as a separate reference", () => {
    const ecef = geodeticToEcef(-78.5, 43, 250);
    const back = ecefToGeodetic(ecef);
    expect(back.lonDeg).toBeCloseTo(-78.5, 8);
    expect(back.latDeg).toBeCloseTo(43, 8);
    expect(back.heightM).toBeCloseTo(250, 3);
    expect(geodeticToEcef(0, 0, 0).x).toBeCloseTo(WGS84_A_M, 6);
    const sphere = sphericalToEcef(0, 0, 0);
    expect(Math.abs(sphere.x - WGS84_A_M)).toBeGreaterThan(1000);
    expect(sphere.x).toBeCloseTo(SPHERE_R_M, 6);
  });

  it("puts the catalog aim on the principal point and hides the far side", () => {
    const spec = catalogSpec();
    const aim = projectLonLat(spec.aimLonDeg, spec.aimLatDeg, spec.elevationM, spec);
    expect(aim.visible).toBe(true);
    expect(aim.u).toBeCloseTo(spec.cx, 4);
    expect(aim.v).toBeCloseTo(spec.cy, 4);
    const hidden = projectLonLat(spec.nadirLonDeg + 180, -spec.nadirLatDeg, 0, spec);
    expect(hidden.visible).toBe(false);
    const frame = cameraFrame(spec);
    const altitude = Math.hypot(frame.origin.x, frame.origin.y, frame.origin.z);
    expect(altitude).toBeGreaterThan(spec.altitudeM);
    expect(altitude).not.toBeCloseTo(spec.altitudeM, 0);
  });

  it("rotates and scales the plate without a geographic warp", () => {
    const spec = { ...catalogSpec(), datum: "sphere" as const, k1: 0 };
    const east = projectLonLat(spec.aimLonDeg + 0.5, spec.aimLatDeg, 0, spec);
    const rolled = projectLonLat(spec.aimLonDeg + 0.5, spec.aimLatDeg, 0, { ...spec, rollDeg: 90 });
    const before = Math.atan2(east.v - spec.cy, east.u - spec.cx);
    const after = Math.atan2(rolled.v - spec.cy, rolled.u - spec.cx);
    const turn = Math.atan2(Math.sin(after - before), Math.cos(after - before));
    expect(Math.abs(Math.abs(turn) - Math.PI / 2)).toBeLessThan(1e-3);
    const doubled = projectLonLat(spec.aimLonDeg + 0.5, spec.aimLatDeg, 0, { ...spec, focalPx: spec.focalPx * 2 });
    expect(Math.hypot(doubled.u - spec.cx, doubled.v - spec.cy)).toBeCloseTo(2 * Math.hypot(east.u - spec.cx, east.v - spec.cy), 3);
    const src = readFileSync("src/lib/flm/vacuum.ts", "utf8");
    expect(src).not.toContain("fitBidir");
    expect(src).not.toContain("buildFingerPlate");
    expect(canTransferLandmarks()).toBe(false);
    expect(HISTORICAL_LOO_KM).toBe(418.8);
    expect(assumedWorkingFocalPx()).toBeGreaterThan(1000);
  });

  it("recovers a synthetic pose and keeps withheld errors out of the fit", () => {
    const truth: VacuumSpec = { ...catalogSpec(), datum: "sphere", yawDeg: 2, pitchDeg: -3, rollDeg: 4, focalPx: 2500, elevationM: 100, k1: 0 };
    const points = grid(truth);
    expect(points.every((point) => Number.isFinite(point.x))).toBe(true);
    const start = { ...truth, yawDeg: 0, pitchDeg: 0, rollDeg: 0, focalPx: 1800 };
    const fit = calibrateVacuum(points, start, ["yawDeg", "pitchDeg", "rollDeg", "focalPx"], 12);
    expect(fit.spec.yawDeg).toBeCloseTo(2, 1);
    expect(fit.spec.pitchDeg).toBeCloseTo(-3, 1);
    expect(fit.spec.rollDeg).toBeCloseTo(4, 1);
    expect(fit.spec.focalPx).toBeCloseTo(2500, -1);
    expect(fit.fitted.rms).toBeLessThan(1);
    expect(fit.fitted.median).toBeLessThan(1);
    expect(fit.fitted.max).toBeLessThan(2);
    const spoiled = points.map((point, index) => (index < 2 ? { ...point, withhold: true, x: point.x + 80, y: point.y - 40 } : point));
    const held = calibrateVacuum(spoiled, start, ["yawDeg", "pitchDeg", "rollDeg", "focalPx"], 12);
    expect(held.spec.yawDeg).toBeCloseTo(fit.spec.yawDeg, 4);
    expect(held.withheld.count).toBe(2);
    expect(held.fitted.count).toBe(7);
    expect(held.withheld.rms).toBeGreaterThan(40);
    expect(held.note.toLowerCase()).not.toContain("anomalous");
    const jacobian = projectionJacobian(points[4]!, truth);
    expect(jacobian.parameters).toContain("focalPx");
    expect(jacobian.geographic.map((item) => item.axis)).toEqual(["lon", "lat"]);
    expect(jacobian.geographic.every((item) => Number.isFinite(item.du) && Number.isFinite(item.dv))).toBe(true);
    const predicted = predictLandmarks(spoiled, held.spec);
    expect(predicted.filter((row) => row.withheld)).toHaveLength(2);
  });

  it("predicts the archived lakes in front of the catalog camera without a TPS correction", () => {
    const marks = controlSet("control_points.csv").points.map((point) => ({ ...point }));
    const spec = catalogSpec();
    const predicted = predictLandmarks(marks, spec);
    const visible = predicted.filter((row) => row.visible);
    expect(visible.length).toBe(marks.length);
    const fit = calibrateVacuum(marks, spec, ["yawDeg", "pitchDeg", "rollDeg"], 4);
    expect(fit.fitted.count).toBe(marks.length);
    expect(fit.note.toLowerCase()).toContain("tps");
    expect(fit.spec.altitudeM).toBe(spec.altitudeM);
  });
});
