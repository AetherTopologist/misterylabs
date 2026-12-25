/**
 * Vacuum camera for ISS031-E-123071.
 * Straight rays and a rectilinear plate. No atmospheric index, and no TPS correction of these residuals.
 */
import { solveLinear } from "../a17/kernel";

export type Vec3 = { x: number; y: number; z: number };
export type Datum = "wgs84" | "sphere";

export const WGS84_A_M = 6378137;
export const WGS84_F = 1 / 298.257223563;
export const SPHERE_R_M = 6371000;

const E2 = WGS84_F * (2 - WGS84_F);
const B_M = WGS84_A_M * (1 - WGS84_F);

export type ParameterClass = "documented" | "inferred" | "estimated" | "assumed" | "experimental" | "unknown";

export type VacuumSpec = {
  nadirLonDeg: number;
  nadirLatDeg: number;
  altitudeM: number;
  aimLonDeg: number;
  aimLatDeg: number;
  elevationM: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  focalPx: number;
  cx: number;
  cy: number;
  k1: number;
  width: number;
  height: number;
  datum: Datum;
};

export type Projection = {
  u: number;
  v: number;
  visible: boolean;
  inFrame: boolean;
  reason: string;
};

export type Landmark = {
  name: string;
  lon: number;
  lat: number;
  x: number;
  y: number;
  withhold?: boolean;
};

export type ResidualStats = { count: number; rms: number; median: number; max: number };

export type CalibrationReport = {
  spec: VacuumSpec;
  iterations: number;
  fitted: ResidualStats;
  withheld: ResidualStats;
  condition: number;
  degenerate: boolean;
  note: string;
  parameters: { name: string; value: number; klass: ParameterClass; sensitivityPx: number }[];
};

export type LandmarkJacobian = {
  name: string;
  parameters: string[];
  du: number[];
  dv: number[];
  geographic: { axis: "lon" | "lat"; stepDeg: number; du: number; dv: number }[];
};

export const VACUUM_BOUNDARY =
  "These are straight vacuum rays through a rectilinear camera. They are not an atmospheric ray, not a TPS warp, and not a finding about anomalous curvature.";

export const PARAMETER_CLASS: Record<keyof Pick<VacuumSpec, "nadirLonDeg" | "nadirLatDeg" | "altitudeM" | "aimLonDeg" | "aimLatDeg" | "elevationM" | "yawDeg" | "pitchDeg" | "rollDeg" | "focalPx" | "cx" | "cy" | "k1">, ParameterClass> = {
  nadirLatDeg: "documented",
  nadirLonDeg: "documented",
  altitudeM: "documented",
  aimLatDeg: "documented",
  aimLonDeg: "documented",
  elevationM: "assumed",
  yawDeg: "estimated",
  pitchDeg: "estimated",
  rollDeg: "estimated",
  focalPx: "assumed",
  cx: "assumed",
  cy: "assumed",
  k1: "experimental",
};

/** Nikon D2Xs sensor width is the manufacturer figure for the named body. It is not an EOL field. */
export const SENSOR_WIDTH_MM = 23.7;

export function assumedWorkingFocalPx(workingWidth = 1440, eolWidth = 4288): number {
  const fullFramePx = (45 / SENSOR_WIDTH_MM) * eolWidth;
  return Math.round(fullFramePx * (workingWidth / eolWidth) * 10) / 10;
}

export function catalogSpec(): VacuumSpec {
  const focalPx = assumedWorkingFocalPx();
  return {
    nadirLonDeg: -64,
    nadirLatDeg: 43.9,
    altitudeM: 385000,
    aimLonDeg: -78.5,
    aimLatDeg: 43,
    elevationM: 0,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    focalPx,
    cx: 720,
    cy: 480,
    k1: 0,
    width: 1440,
    height: 960,
    datum: "wgs84",
  };
}

function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}
function mul(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}
function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
function unit(a: Vec3): Vec3 {
  const n = Math.hypot(a.x, a.y, a.z) || 1;
  return mul(a, 1 / n);
}

function rodrigues(v: Vec3, axis: Vec3, radians: number): Vec3 {
  const k = unit(axis);
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
}

export function geodeticToEcef(lonDeg: number, latDeg: number, heightM: number): Vec3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const n = WGS84_A_M / Math.sqrt(1 - E2 * sinLat * sinLat);
  return {
    x: (n + heightM) * cosLat * Math.cos(lon),
    y: (n + heightM) * cosLat * Math.sin(lon),
    z: (n * (1 - E2) + heightM) * sinLat,
  };
}

export function ecefToGeodetic(p: Vec3): { lonDeg: number; latDeg: number; heightM: number } {
  const ep2 = (WGS84_A_M * WGS84_A_M - B_M * B_M) / (B_M * B_M);
  const lon = Math.atan2(p.y, p.x);
  const radial = Math.hypot(p.x, p.y);
  const theta = Math.atan2(p.z * WGS84_A_M, radial * B_M);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const lat = Math.atan2(p.z + ep2 * B_M * sinT * sinT * sinT, radial - E2 * WGS84_A_M * cosT * cosT * cosT);
  const sinLat = Math.sin(lat);
  const n = WGS84_A_M / Math.sqrt(1 - E2 * sinLat * sinLat);
  const height = radial / Math.cos(lat) - n;
  return { lonDeg: (lon * 180) / Math.PI, latDeg: (lat * 180) / Math.PI, heightM: height };
}

export function sphericalToEcef(lonDeg: number, latDeg: number, heightM: number, radiusM = SPHERE_R_M): Vec3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const r = radiusM + heightM;
  return { x: r * Math.cos(lat) * Math.cos(lon), y: r * Math.cos(lat) * Math.sin(lon), z: r * Math.sin(lat) };
}

export function toEcef(lonDeg: number, latDeg: number, heightM: number, datum: Datum): Vec3 {
  return datum === "sphere" ? sphericalToEcef(lonDeg, latDeg, heightM) : geodeticToEcef(lonDeg, latDeg, heightM);
}

function radii(datum: Datum): { a: number; b: number } {
  return datum === "sphere" ? { a: SPHERE_R_M, b: SPHERE_R_M } : { a: WGS84_A_M, b: B_M };
}

function rayParameters(origin: Vec3, dir: Vec3, a: number, b: number): number[] {
  const aa = a * a;
  const bb = b * b;
  const A = (dir.x * dir.x + dir.y * dir.y) / aa + (dir.z * dir.z) / bb;
  const B = 2 * ((origin.x * dir.x + origin.y * dir.y) / aa + (origin.z * dir.z) / bb);
  const C = (origin.x * origin.x + origin.y * origin.y) / aa + (origin.z * origin.z) / bb - 1;
  const disc = B * B - 4 * A * C;
  if (!(disc >= 0) || Math.abs(A) < 1e-18) return [];
  const root = Math.sqrt(disc);
  return [(-B - root) / (2 * A), (-B + root) / (2 * A)];
}

export function cameraFrame(spec: VacuumSpec): { origin: Vec3; right: Vec3; up: Vec3; forward: Vec3 } {
  const origin = toEcef(spec.nadirLonDeg, spec.nadirLatDeg, spec.altitudeM, spec.datum);
  const ground = toEcef(spec.nadirLonDeg, spec.nadirLatDeg, 0, spec.datum);
  const localUp = unit(sub(origin, ground));
  let forward = unit(sub(toEcef(spec.aimLonDeg, spec.aimLatDeg, spec.elevationM, spec.datum), origin));
  let right = cross(forward, localUp);
  if (Math.hypot(right.x, right.y, right.z) < 1e-8) right = cross(forward, { x: 0, y: 1, z: 0 });
  right = unit(right);
  const yaw = (spec.yawDeg * Math.PI) / 180;
  forward = unit(rodrigues(forward, localUp, yaw));
  right = unit(rodrigues(right, localUp, yaw));
  const pitch = (spec.pitchDeg * Math.PI) / 180;
  forward = unit(rodrigues(forward, right, pitch));
  const roll = (spec.rollDeg * Math.PI) / 180;
  right = unit(rodrigues(right, forward, roll));
  const up = unit(cross(right, forward));
  return { origin, right, up, forward };
}

function blank(reason: string): Projection {
  return { u: Number.NaN, v: Number.NaN, visible: false, inFrame: false, reason };
}

export function projectEcef(point: Vec3, spec: VacuumSpec): Projection {
  const cam = cameraFrame(spec);
  const rel = sub(point, cam.origin);
  const z = dot(rel, cam.forward);
  const x = dot(rel, cam.right);
  const y = dot(rel, cam.up);
  if (!(z > 1)) return blank("behind the camera");
  const { a, b } = radii(spec.datum);
  if (rayParameters(cam.origin, rel, a, b).some((t) => t > 1e-4 && t < 0.999)) return blank("occluded by the Earth");
  let u = spec.cx + spec.focalPx * (x / z);
  let v = spec.cy - spec.focalPx * (y / z);
  if (spec.k1 !== 0) {
    const scale = Math.min(spec.width, spec.height) / 2 || 1;
    const dx = (u - spec.cx) / scale;
    const dy = (v - spec.cy) / scale;
    const radial = 1 + spec.k1 * (dx * dx + dy * dy);
    u = spec.cx + (u - spec.cx) * radial;
    v = spec.cy + (v - spec.cy) * radial;
  }
  if (!Number.isFinite(u) || !Number.isFinite(v)) return blank("projection was not finite");
  const inFrame = u >= 0 && v >= 0 && u <= spec.width && v <= spec.height;
  return { u, v, visible: true, inFrame, reason: inFrame ? "in the declared frame" : "outside the declared frame" };
}

export function projectLonLat(lonDeg: number, latDeg: number, heightM: number, spec: VacuumSpec): Projection {
  return projectEcef(toEcef(lonDeg, latDeg, heightM, spec.datum), spec);
}

export function predictLandmarks(points: Landmark[], spec: VacuumSpec): {
  name: string;
  observedX: number;
  observedY: number;
  predictedU: number;
  predictedV: number;
  visible: boolean;
  reason: string;
  residualPx: number | null;
  withheld: boolean;
}[] {
  return points.map((point) => {
    const predicted = projectLonLat(point.lon, point.lat, spec.elevationM, spec);
    const residualPx = predicted.visible ? Math.hypot(point.x - predicted.u, point.y - predicted.v) : null;
    return {
      name: point.name,
      observedX: point.x,
      observedY: point.y,
      predictedU: predicted.u,
      predictedV: predicted.v,
      visible: predicted.visible,
      reason: predicted.reason,
      residualPx,
      withheld: Boolean(point.withhold),
    };
  });
}

export function residualStats(values: number[]): ResidualStats {
  if (!values.length) return { count: 0, rms: Number.NaN, median: Number.NaN, max: Number.NaN };
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const rms = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
  return { count: values.length, rms, median, max: sorted[sorted.length - 1]! };
}

const TUNABLE = ["yawDeg", "pitchDeg", "rollDeg", "focalPx", "cx", "cy", "k1"] as const;
type Tunable = (typeof TUNABLE)[number];

const STEP: Record<Tunable, number> = {
  yawDeg: 0.02,
  pitchDeg: 0.02,
  rollDeg: 0.05,
  focalPx: 1,
  cx: 0.5,
  cy: 0.5,
  k1: 1e-4,
};

function bounds(spec: VacuumSpec, key: Tunable): [number, number] {
  if (key === "yawDeg" || key === "pitchDeg") return [-30, 30];
  if (key === "rollDeg") return [-180, 180];
  if (key === "focalPx") return [400, 12000];
  if (key === "cx") return [spec.width * 0.2, spec.width * 0.8];
  if (key === "cy") return [spec.height * 0.2, spec.height * 0.8];
  return [-0.8, 0.8];
}

function clipSpec(spec: VacuumSpec, keys: Tunable[]): VacuumSpec {
  const next = { ...spec };
  for (const key of keys) {
    const [lo, hi] = bounds(spec, key);
    next[key] = Math.min(hi, Math.max(lo, next[key]));
  }
  return next;
}

function residualsOf(points: Landmark[], spec: VacuumSpec): { rows: { point: Landmark; u: number; v: number }[]; stats: ResidualStats } {
  const rows: { point: Landmark; u: number; v: number }[] = [];
  const magnitudes: number[] = [];
  for (const point of points) {
    const predicted = projectLonLat(point.lon, point.lat, spec.elevationM, spec);
    if (!predicted.visible) continue;
    rows.push({ point, u: predicted.u, v: predicted.v });
    magnitudes.push(Math.hypot(point.x - predicted.u, point.y - predicted.v));
  }
  return { rows, stats: residualStats(magnitudes) };
}

function jacobianEigenRatio(matrix: number[][]): number {
  const n = matrix.length;
  if (n === 0) return Number.NaN;
  const a = matrix.map((row) => row.slice());
  for (let sweep = 0; sweep < 24; sweep++) {
    let p = 0;
    let q = 1;
    let largest = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const value = Math.abs(a[i]![j]!);
        if (value > largest) {
          largest = value;
          p = i;
          q = j;
        }
      }
    }
    if (largest < 1e-12) break;
    const app = a[p]![p]!;
    const aqq = a[q]![q]!;
    const apq = a[p]![q]!;
    const tau = (aqq - app) / (2 * apq);
    const t = Math.sign(tau || 1) / (Math.abs(tau) + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    for (let k = 0; k < n; k++) {
      const aik = a[p]![k]!;
      const aqk = a[q]![k]!;
      a[p]![k] = c * aik - s * aqk;
      a[q]![k] = s * aik + c * aqk;
    }
    for (let k = 0; k < n; k++) {
      const akp = a[k]![p]!;
      const akq = a[k]![q]!;
      a[k]![p] = c * akp - s * akq;
      a[k]![q] = s * akp + c * akq;
    }
    a[p]![p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    a[q]![q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    a[p]![q] = 0;
    a[q]![p] = 0;
  }
  const ev = a.map((row, index) => Math.abs(row[index]!)).filter((value) => value > 1e-14);
  if (ev.length < 2) return Number.POSITIVE_INFINITY;
  return Math.max(...ev) / Math.min(...ev);
}

export function calibrateVacuum(
  points: Landmark[],
  start: VacuumSpec,
  keys: Tunable[] = ["yawDeg", "pitchDeg", "rollDeg", "focalPx"],
  iterations = 10,
): CalibrationReport {
  const training = points.filter((point) => !point.withhold);
  const held = points.filter((point) => point.withhold);
  let spec = clipSpec(start, keys);
  if (training.length < 4) {
    return {
      spec,
      iterations: 0,
      fitted: residualsOf(training, spec).stats,
      withheld: residualsOf(held, spec).stats,
      condition: Number.NaN,
      degenerate: true,
      note: "Fewer than four visible training landmarks. No pose was solved, and withheld points were not used to fill the gap.",
      parameters: parameterReport(spec, points, keys),
    };
  }
  let used = 0;
  let lambda = 1e-2;
  let last = residualsOf(training, spec);
  for (let iter = 0; iter < iterations; iter++) {
    const base = residualsOf(training, spec);
    if (base.rows.length < 4) break;
    const n = keys.length;
    const jtj = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    const jtr = new Array<number>(n).fill(0);
    const columns = keys.map((key) => {
      const trial = clipSpec({ ...spec, [key]: spec[key] + STEP[key] }, keys);
      return residualsOf(training, trial);
    });
    for (const row of base.rows) {
      const ru = row.point.x - row.u;
      const rv = row.point.y - row.v;
      const grads: { du: number; dv: number }[] = [];
      let usable = true;
      for (let k = 0; k < n; k++) {
        const shifted = columns[k]!.rows.find((item) => item.point.name === row.point.name);
        if (!shifted) {
          usable = false;
          break;
        }
        grads.push({ du: (shifted.u - row.u) / STEP[keys[k]!]!, dv: (shifted.v - row.v) / STEP[keys[k]!]! });
      }
      if (!usable) continue;
      for (let r = 0; r < n; r++) {
        jtr[r] += grads[r]!.du * ru + grads[r]!.dv * rv;
        for (let c = 0; c < n; c++) jtj[r]![c] += grads[r]!.du * grads[c]!.du + grads[r]!.dv * grads[c]!.dv;
      }
    }
    for (let k = 0; k < n; k++) jtj[k]![k] += lambda * (jtj[k]![k] + 1);
    const delta = solveLinear(jtj, jtr);
    if (delta.length !== n || delta.some((value) => !Number.isFinite(value))) {
      lambda *= 10;
      continue;
    }
    const candidate = clipSpec({
      ...spec,
      ...Object.fromEntries(keys.map((key, index) => [key, spec[key] + delta[index]!])),
    }, keys);
    const next = residualsOf(training, candidate);
    if (!Number.isFinite(next.stats.rms) || (Number.isFinite(base.stats.rms) && next.stats.rms > base.stats.rms * 1.001)) {
      lambda *= 8;
      continue;
    }
    spec = candidate;
    last = next;
    used += 1;
    lambda = Math.max(lambda * 0.3, 1e-6);
    if (Math.max(...delta.map(Math.abs)) < 1e-4) break;
  }
  const condition = jacobianEigenRatio(normalMatrix(training, spec, keys));
  const degenerate = !Number.isFinite(condition) || condition > 1e8;
  return {
    spec,
    iterations: used,
    fitted: last.stats,
    withheld: residualsOf(held, spec).stats,
    condition,
    degenerate,
    note: degenerate
      ? "The normal matrix is ill-conditioned. Focal length and aim can trade off. This is not a unique calibration, and it was not corrected with the geographic TPS."
      : "Bounded vacuum fit of the training landmarks. Withheld residuals were scored after the fit and were not part of it. TPS was not applied.",
    parameters: parameterReport(spec, training, keys),
  };
}

function normalMatrix(points: Landmark[], spec: VacuumSpec, keys: Tunable[]): number[][] {
  const base = residualsOf(points, spec);
  const n = keys.length;
  const jtj = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const columns = keys.map((key) => residualsOf(points, { ...spec, [key]: spec[key] + STEP[key] }));
  for (const row of base.rows) {
    const grads: { du: number; dv: number }[] = [];
    let usable = true;
    for (let k = 0; k < n; k++) {
      const shifted = columns[k]!.rows.find((item) => item.point.name === row.point.name);
      if (!shifted) {
        usable = false;
        break;
      }
      grads.push({ du: (shifted.u - row.u) / STEP[keys[k]!]!, dv: (shifted.v - row.v) / STEP[keys[k]!]! });
    }
    if (!usable) continue;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) jtj[r]![c] += grads[r]!.du * grads[c]!.du + grads[r]!.dv * grads[c]!.dv;
    }
  }
  return jtj;
}

function parameterReport(spec: VacuumSpec, points: Landmark[], keys: Tunable[]) {
  const names: (keyof typeof PARAMETER_CLASS)[] = ["yawDeg", "pitchDeg", "rollDeg", "focalPx", "cx", "cy", "k1", "elevationM", "altitudeM"];
  return names.map((name) => {
    let sensitivityPx = Number.NaN;
    if ((TUNABLE as readonly string[]).includes(name) && keys.includes(name as Tunable)) {
      const key = name as Tunable;
      const before = residualsOf(points, spec).stats.rms;
      const after = residualsOf(points, { ...spec, [key]: spec[key] + STEP[key] }).stats.rms;
      sensitivityPx = Number.isFinite(before) && Number.isFinite(after) ? Math.abs(after - before) : Number.NaN;
    }
    return { name, value: spec[name], klass: PARAMETER_CLASS[name], sensitivityPx };
  });
}

export function projectionJacobian(point: Landmark, spec: VacuumSpec, keys: Tunable[] = ["yawDeg", "pitchDeg", "rollDeg", "focalPx", "cx", "cy"]): LandmarkJacobian {
  const base = projectLonLat(point.lon, point.lat, spec.elevationM, spec);
  const du: number[] = [];
  const dv: number[] = [];
  for (const key of keys) {
    const shifted = projectLonLat(point.lon, point.lat, spec.elevationM, { ...spec, [key]: spec[key] + STEP[key] });
    du.push(base.visible && shifted.visible ? (shifted.u - base.u) / STEP[key] : Number.NaN);
    dv.push(base.visible && shifted.visible ? (shifted.v - base.v) / STEP[key] : Number.NaN);
  }
  const geo = (axis: "lon" | "lat", stepDeg: number) => {
    const shifted = projectLonLat(
      point.lon + (axis === "lon" ? stepDeg : 0),
      point.lat + (axis === "lat" ? stepDeg : 0),
      spec.elevationM,
      spec,
    );
    return {
      axis,
      stepDeg,
      du: base.visible && shifted.visible ? (shifted.u - base.u) / stepDeg : Number.NaN,
      dv: base.visible && shifted.visible ? (shifted.v - base.v) / stepDeg : Number.NaN,
    };
  };
  return { name: point.name, parameters: [...keys], du, dv, geographic: [geo("lon", 0.01), geo("lat", 0.01)] };
}

export const REGISTRATION_NOTE =
  "The prediction frame is the 1440 × 960 working raster by assumption. It is not a homography from the EOL 4288 × 2848 JPEG. Control points are not transferred.";
