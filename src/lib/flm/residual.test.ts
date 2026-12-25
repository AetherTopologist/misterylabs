import { describe, expect, it } from "vitest";
import { controlSet } from "./datasets";
import { canTransferLandmarks } from "./registration";
import {
  catalogVacuumField,
  fitObserved,
  geographicHull,
  metricScale,
  observedProvider,
  residualFromJacobians,
  rotateBasis,
  sampleResidualField,
  type Mat2,
} from "./residual";
import { HISTORICAL_LOO_KM } from "../a17/provenance";
import { pointInPoly } from "../a17/kernel";
import { calibrateVacuum, catalogSpec } from "./vacuum";

const I: Mat2 = [[1, 0], [0, 1]];

describe("residual chamber", () => {
  it("returns the identity when the two mappings agree", () => {
    const same = residualFromJacobians(I, I);
    expect(same.refused).toBe(false);
    expect(same.stretchMajor).toBeCloseTo(1, 8);
    expect(same.stretchMinor).toBeCloseTo(1, 8);
    expect(same.areaRatio).toBeCloseTo(1, 8);
    expect(same.anisotropy).toBeCloseTo(1, 8);
    expect(same.E?.[0][0]).toBeCloseTo(0, 8);
    expect(same.E?.[1][1]).toBeCloseTo(0, 8);
  });

  it("keeps unit stretches under a rotation and recovers scale", () => {
    const rotation: Mat2 = [[0, -1], [1, 0]];
    const turned = residualFromJacobians(rotation, I);
    expect(turned.refused).toBe(false);
    expect(turned.stretchMajor).toBeCloseTo(1, 8);
    expect(turned.stretchMinor).toBeCloseTo(1, 8);
    expect(turned.areaRatio).toBeCloseTo(1, 8);
    const scaled: Mat2 = [[2, 0], [0, 0.5]];
    const scale = residualFromJacobians(scaled, I);
    expect(scale.stretchMajor).toBeCloseTo(2, 8);
    expect(scale.stretchMinor).toBeCloseTo(0.5, 8);
    expect(scale.areaRatio).toBeCloseTo(1, 8);
    expect(scale.anisotropy).toBeCloseTo(4, 8);
    expect(scale.geographicDeg).toBeCloseTo(0, 6);
    expect(scale.E?.[0][0]).toBeCloseTo(1.5, 8);
    expect(scale.E?.[1][1]).toBeCloseTo(-0.375, 8);
  });

  it("refuses a singular map and is unchanged by a geographic basis rotation", () => {
    expect(residualFromJacobians([[1, 0], [0, 0]], I).refused).toBe(true);
    const observed: Mat2 = [[2, 0.3], [0.1, 0.8]];
    const predicted: Mat2 = [[1.2, -0.2], [0.05, 0.7]];
    const before = residualFromJacobians(observed, predicted);
    const angle = 0.4;
    const after = residualFromJacobians(rotateBasis(observed, angle), rotateBasis(predicted, angle));
    expect(before.refused).toBe(false);
    expect(after.stretchMajor).toBeCloseTo(before.stretchMajor, 8);
    expect(after.stretchMinor).toBeCloseTo(before.stretchMinor, 8);
    expect(after.areaRatio).toBeCloseTo(before.areaRatio, 8);
    expect(after.F?.[0][0]).toBeCloseTo(before.F?.[0][0] ?? 0, 8);
    expect(after.F?.[1][0]).toBeCloseTo(before.F?.[1][0] ?? 0, 6);
  });

  it("matches the observed map to itself inside the landmark hull", () => {
    const points = controlSet("control_points.csv").points.map((point) => ({ ...point }));
    const model = fitObserved(points);
    expect(model).not.toBeNull();
    const field = sampleResidualField(points, observedProvider(model!), 1);
    const accepted = field.filter((sample) => sample.supported && !sample.refused);
    expect(accepted.length).toBeGreaterThan(3);
    for (const sample of accepted) {
      expect(sample.stretchMajor).toBeCloseTo(1, 6);
      expect(sample.stretchMinor).toBeCloseTo(1, 6);
      expect(sample.areaRatio).toBeCloseTo(1, 6);
    }
    expect(field.some((sample) => !sample.supported && sample.reason.includes("hull"))).toBe(true);
    const hull = geographicHull(points);
    expect(pointInPoly({ x: 0, y: 0 }, hull)).toBe(false);
    const vacuum = catalogVacuumField(points, 1).filter((sample) => sample.supported && !sample.refused);
    expect(vacuum.length).toBeGreaterThan(3);
    expect(vacuum.some((sample) => Math.abs(sample.stretchMajor - 1) > 0.05)).toBe(true);
    const scale = metricScale(43, 0);
    expect(scale.eastPerDeg).toBeGreaterThan(1000);
    expect(scale.eastPerDeg).toBeLessThan(scale.northPerDeg);
  });

  it("does not let a withheld observation move the camera", () => {
    const points = controlSet("control_points.csv").points.map((point) => ({ ...point }));
    const name = points[0]!.name;
    const keys = ["yawDeg", "pitchDeg", "rollDeg"] as const;
    const clean = calibrateVacuum(points.map((point) => ({ ...point, withhold: point.name === name })), catalogSpec(), keys, 4);
    const spoiled = calibrateVacuum(points.map((point) => ({ ...point, withhold: point.name === name, x: point.name === name ? point.x + 80 : point.x })), catalogSpec(), keys, 4);
    expect(spoiled.spec.yawDeg).toBeCloseTo(clean.spec.yawDeg, 6);
    expect(spoiled.spec.rollDeg).toBeCloseTo(clean.spec.rollDeg, 6);
    expect(canTransferLandmarks()).toBe(false);
    expect(HISTORICAL_LOO_KM).toBe(418.8);
  });
});
