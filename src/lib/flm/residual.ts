/**
 * Residual deformation between the observed landmark map and an independent prediction.
 * Stretches here are properties of the two mappings. They are not material strain
 * and they are not the curvature of a surface.
 */
import { convexHull, evalInv, fitBidir, pointInPoly, tpsGrad, type Bidir, type XY } from "../a17/kernel";
import { WGS84_A_M, WGS84_F, calibrateVacuum, catalogSpec, projectLonLat, type Landmark, type VacuumSpec } from "./vacuum";

export type Mat2 = [[number, number], [number, number]];

export type RaySample = { u: number; v: number; visible: boolean; reason: string };

export type JacobianReport = {
  J: Mat2 | null;
  condition: number;
  singular: boolean;
  reason: string;
};

/** A predicted field. A later xPRIMEray transport can implement this. This module does not. */
export type PredictedProvider = {
  id: string;
  kind: "vacuum" | "observed-tps" | "xprimeray";
  project(lon: number, lat: number, heightM: number): RaySample;
  jacobian(lon: number, lat: number, heightM: number): JacobianReport;
};

export const RESIDUAL_BOUNDARY =
  "Residual stretch compares two maps of the same geographic step. It is not physical strain, not surface curvature, and not an atmospheric ray.";

export const GRIN_RESERVED =
  "The predicted-field interface can accept an xPRIMEray Jacobian later. This chamber does not run atmospheric GRIN or nonstandard gravitational transport.";

export const CONDITION_LIMIT = 1e6;
const E2 = WGS84_F * (2 - WGS84_F);

export function metricScale(latDeg: number, heightM = 0): { eastPerDeg: number; northPerDeg: number } {
  const lat = (latDeg * Math.PI) / 180;
  const w = Math.sqrt(1 - E2 * Math.sin(lat) * Math.sin(lat));
  const north = WGS84_A_M * (1 - E2) / (w * w * w);
  const east = WGS84_A_M / w;
  const deg = Math.PI / 180;
  return { eastPerDeg: (east + heightM) * Math.cos(lat) * deg, northPerDeg: (north + heightM) * deg };
}

export function toMetric(perDegree: Mat2, latDeg: number, heightM = 0): Mat2 {
  const scale = metricScale(latDeg, heightM);
  return [
    [perDegree[0][0] / scale.eastPerDeg, perDegree[0][1] / scale.northPerDeg],
    [perDegree[1][0] / scale.eastPerDeg, perDegree[1][1] / scale.northPerDeg],
  ];
}

export function rotateBasis(J: Mat2, radians: number): Mat2 {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  const R: Mat2 = [[c, -s], [s, c]];
  return mul(J, R);
}

function mul(a: Mat2, b: Mat2): Mat2 {
  return [
    [a[0][0] * b[0][0] + a[0][1] * b[1][0], a[0][0] * b[0][1] + a[0][1] * b[1][1]],
    [a[1][0] * b[0][0] + a[1][1] * b[1][0], a[1][0] * b[0][1] + a[1][1] * b[1][1]],
  ];
}

function transpose(a: Mat2): Mat2 {
  return [[a[0][0], a[1][0]], [a[0][1], a[1][1]]];
}

export function invert2(m: Mat2): { inv: Mat2; det: number } | null {
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
  if (!Number.isFinite(det) || Math.abs(det) < 1e-18) return null;
  return { det, inv: [[m[1][1] / det, -m[0][1] / det], [-m[1][0] / det, m[0][0] / det]] };
}

export function principalStretches(m: Mat2): { major: number; minor: number; geographicDeg: number; imageDeg: number; condition: number } | null {
  if (m.flat().some((value) => !Number.isFinite(value))) return null;
  const ata = mul(transpose(m), m);
  const trace = ata[0][0] + ata[1][1];
  const det = ata[0][0] * ata[1][1] - ata[0][1] * ata[0][1];
  const disc = Math.sqrt(Math.max(trace * trace / 4 - det, 0));
  const l1 = trace / 2 + disc;
  const l2 = trace / 2 - disc;
  if (!(l1 >= 0) || !(l2 >= 0)) return null;
  const major = Math.sqrt(l1);
  const minor = Math.sqrt(l2);
  const geographic = eigenvector(ata, l1);
  const aat = mul(m, transpose(m));
  const image = eigenvector(aat, major * major);
  return {
    major,
    minor,
    geographicDeg: (Math.atan2(geographic[1], geographic[0]) * 180) / Math.PI,
    imageDeg: (Math.atan2(image[1], image[0]) * 180) / Math.PI,
    condition: minor > 1e-14 ? major / minor : Number.POSITIVE_INFINITY,
  };
}

function eigenvector(ata: Mat2, lambda: number): [number, number] {
  const a = ata[0][0] - lambda;
  const b = ata[0][1];
  if (Math.hypot(a, b) < 1e-12) return [1, 0];
  const norm = Math.hypot(-b, a) || 1;
  return [-b / norm, a / norm];
}

export type ResidualAlgebra = {
  refused: boolean;
  reason: string;
  F: Mat2 | null;
  stretchMajor: number;
  stretchMinor: number;
  areaRatio: number;
  anisotropy: number;
  geographicDeg: number;
  imageDeg: number;
  conditionObs: number;
  conditionVac: number;
  E: Mat2 | null;
};

export function residualFromJacobians(observed: Mat2, predicted: Mat2, limit = CONDITION_LIMIT): ResidualAlgebra {
  const obs = principalStretches(observed);
  const vac = principalStretches(predicted);
  const blank = (reason: string): ResidualAlgebra => ({
    refused: true,
    reason,
    F: null,
    stretchMajor: Number.NaN,
    stretchMinor: Number.NaN,
    areaRatio: Number.NaN,
    anisotropy: Number.NaN,
    geographicDeg: Number.NaN,
    imageDeg: Number.NaN,
    conditionObs: obs?.condition ?? Number.NaN,
    conditionVac: vac?.condition ?? Number.NaN,
    E: null,
  });
  if (!obs || !vac) return blank("A Jacobian was not finite.");
  if (obs.minor < 1e-12 || vac.minor < 1e-12 || obs.condition > limit || vac.condition > limit) {
    return blank("A Jacobian is singular or poorly conditioned.");
  }
  const inverted = invert2(predicted);
  if (!inverted) return blank("The predicted Jacobian could not be inverted.");
  const F = mul(observed, inverted.inv);
  const stretch = principalStretches(F);
  if (!stretch) return blank("The residual mapping was not finite.");
  const ftf = mul(transpose(F), F);
  const E: Mat2 = [[0.5 * (ftf[0][0] - 1), 0.5 * ftf[0][1]], [0.5 * ftf[1][0], 0.5 * (ftf[1][1] - 1)]];
  return {
    refused: false,
    reason: "accepted",
    F,
    stretchMajor: stretch.major,
    stretchMinor: stretch.minor,
    areaRatio: inverted.det === 0 ? Number.NaN : (observed[0][0] * observed[1][1] - observed[0][1] * observed[1][0]) / inverted.det,
    anisotropy: stretch.minor > 1e-14 ? stretch.major / stretch.minor : Number.POSITIVE_INFINITY,
    geographicDeg: stretch.geographicDeg,
    imageDeg: stretch.imageDeg,
    conditionObs: obs.condition,
    conditionVac: vac.condition,
    E,
  };
}

function degreeJacobian(base: RaySample, east: RaySample, north: RaySample, stepDeg: number): Mat2 | null {
  if (!base.visible || !east.visible || !north.visible) return null;
  return [
    [(east.u - base.u) / stepDeg, (north.u - base.u) / stepDeg],
    [(east.v - base.v) / stepDeg, (north.v - base.v) / stepDeg],
  ];
}

export function vacuumProvider(spec: VacuumSpec): PredictedProvider {
  return {
    id: "vacuum",
    kind: "vacuum",
    project(lon, lat, heightM) {
      const projected = projectLonLat(lon, lat, heightM, spec);
      return { u: projected.u, v: projected.v, visible: projected.visible, reason: projected.reason };
    },
    jacobian(lon, lat, heightM) {
      const step = 1e-4;
      const Jdeg = degreeJacobian(
        this.project(lon, lat, heightM),
        this.project(lon + step, lat, heightM),
        this.project(lon, lat + step, heightM),
        step,
      );
      if (!Jdeg) return { J: null, condition: Number.NaN, singular: true, reason: "The vacuum ray missed this geographic step." };
      const J = toMetric(Jdeg, lat, heightM);
      const stretch = principalStretches(J);
      const singular = !stretch || stretch.minor < 1e-14 || stretch.condition > CONDITION_LIMIT;
      return { J, condition: stretch?.condition ?? Number.NaN, singular, reason: singular ? "Vacuum Jacobian is poorly conditioned." : "accepted" };
    },
  };
}

export function observedProvider(model: Bidir): PredictedProvider {
  return {
    id: "observed-tps",
    kind: "observed-tps",
    project(lon, lat) {
      const image = evalInv(model, { lon, lat });
      const visible = Number.isFinite(image.x) && Number.isFinite(image.y);
      return { u: image.x, v: image.y, visible, reason: visible ? "observed map" : "observed map was not finite" };
    },
    jacobian(lon, lat, heightM) {
      const q = { x: lon, y: lat };
      const [xLon, xLat] = tpsGrad(model.invX, q);
      const [yLon, yLat] = tpsGrad(model.invY, q);
      const J = toMetric([[xLon, xLat], [yLon, yLat]], lat, heightM);
      const stretch = principalStretches(J);
      const singular = !stretch || stretch.minor < 1e-14 || stretch.condition > CONDITION_LIMIT;
      return { J, condition: stretch?.condition ?? Number.NaN, singular, reason: singular ? "Observed Jacobian is poorly conditioned." : "accepted" };
    },
  };
}

export type ResidualSample = ResidualAlgebra & {
  lon: number;
  lat: number;
  x: number;
  y: number;
  supported: boolean;
  observedAnisotropy: number;
  vacuumAnisotropy: number;
  observedImageDeg: number;
  vacuumImageDeg: number;
};

export function geographicHull(points: { lon: number; lat: number }[]): XY[] {
  return convexHull(points.map((point) => ({ x: point.lon, y: point.lat })));
}

export function fitObserved(points: Landmark[]): Bidir | null {
  const ready = points.filter((point) => !point.withhold);
  if (ready.length < 6) return null;
  return fitBidir(
    ready.map((point) => ({ x: point.x, y: point.y })),
    ready.map((point) => ({ lon: point.lon, lat: point.lat })),
    0.01,
  );
}

export function sampleResidualField(
  points: Landmark[],
  predicted: PredictedProvider,
  stepDeg = 0.5,
  heightM = 0,
): ResidualSample[] {
  const model = fitObserved(points);
  if (!model) return [];
  const observed = observedProvider(model);
  const hull = geographicHull(points.filter((point) => !point.withhold));
  let lon0 = Infinity;
  let lon1 = -Infinity;
  let lat0 = Infinity;
  let lat1 = -Infinity;
  for (const point of hull) {
    lon0 = Math.min(lon0, point.x);
    lon1 = Math.max(lon1, point.x);
    lat0 = Math.min(lat0, point.y);
    lat1 = Math.max(lat1, point.y);
  }
  const samples: ResidualSample[] = [];
  for (let lon = lon0; lon <= lon1 + 1e-9; lon += stepDeg) {
    for (let lat = lat0; lat <= lat1 + 1e-9; lat += stepDeg) {
      const supported = pointInPoly({ x: lon, y: lat }, hull);
      const obs = observed.jacobian(lon, lat, heightM);
      const vac = predicted.jacobian(lon, lat, heightM);
      const image = observed.project(lon, lat, heightM);
      const algebra = obs.J && vac.J ? residualFromJacobians(obs.J, vac.J) : residualFromJacobians([[0, 0], [0, 0]], [[1, 0], [0, 1]]);
      const observedStretch = obs.J ? principalStretches(obs.J) : null;
      const vacuumStretch = vac.J ? principalStretches(vac.J) : null;
      const refused = !supported || algebra.refused || obs.singular || vac.singular;
      samples.push({
        ...algebra,
        refused,
        reason: !supported ? "Outside the landmark hull." : obs.singular ? obs.reason : vac.singular ? vac.reason : algebra.reason,
        lon,
        lat,
        x: image.u,
        y: image.v,
        supported,
        observedAnisotropy: observedStretch?.condition ?? Number.NaN,
        vacuumAnisotropy: vacuumStretch?.condition ?? Number.NaN,
        observedImageDeg: observedStretch?.imageDeg ?? Number.NaN,
        vacuumImageDeg: vacuumStretch?.imageDeg ?? Number.NaN,
      });
    }
  }
  return samples;
}

export function fieldSummary(samples: ResidualSample[]) {
  const accepted = samples.filter((sample) => sample.supported && !sample.refused);
  const mid = (values: number[]) => {
    if (!values.length) return Number.NaN;
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)]!;
  };
  return {
    samples: samples.length,
    supported: samples.filter((sample) => sample.supported).length,
    accepted: accepted.length,
    refused: samples.filter((sample) => sample.supported && sample.refused).length,
    medianStretch: mid(accepted.map((sample) => sample.stretchMajor)),
    medianArea: mid(accepted.map((sample) => sample.areaRatio)),
    medianAnisotropy: mid(accepted.map((sample) => sample.anisotropy)),
  };
}

export function catalogVacuumField(points: Landmark[], stepDeg = 0.5) {
  return sampleResidualField(points, vacuumProvider(catalogSpec()), stepDeg, catalogSpec().elevationM);
}

export function fittedVacuumField(points: Landmark[], stepDeg = 0.5) {
  const fit = calibrateVacuum(points, catalogSpec(), ["yawDeg", "pitchDeg", "rollDeg", "focalPx"], 8);
  return { fit, samples: sampleResidualField(points, vacuumProvider(fit.spec), stepDeg, fit.spec.elevationM) };
}
