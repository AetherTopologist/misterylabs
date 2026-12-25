/**
 * Image-plane limb laboratory. Curves here are drawings in a photograph.
 * None of them is a measurement of whether the Earth is concave.
 */
import { solveLinear } from "../a17/kernel";
import { fitCircle, fitParabola, type CircleModel, type ParabolaModel, type XY } from "./limb";

export type EllipseModel = {
  mode: "ellipse";
  cx: number;
  cy: number;
  a: number;
  b: number;
  theta: number;
};

export type CurveKind = "circle" | "ellipse" | "parabola";

export type ResidualReport = {
  rms: number;
  max: number;
  count: number;
};

export type ParameterUncertainty = {
  name: string;
  value: number;
  bootstrapStd: number;
  sensitivity: number;
};

export type CurveAttempt = {
  kind: CurveKind;
  status: "converged" | "failed";
  reason: string;
  orthogonal: ResidualReport | null;
  parameters: ParameterUncertainty[];
  bootstrapDraws: number;
  bootstrapFailures: number;
  bootstrapFailureFraction: number;
  sampleCount: number;
  /** A failed ellipse is never rewritten as a circle. This stays false. */
  substituted: false;
};

export const GEOMETRIC_DISTANCE_NOTE =
  "Circle, ellipse, and parabola are scored on the same samples by orthogonal geometric distance. The circle's parameters are the algebraic fit. The parabola's parameters are the vertical least-squares estimate. The ellipse minimizes the orthogonal distance. A failed ellipse is not replaced by a circle.";

export const SAMPLE_CLASS_NOTE = {
  "archived-curve":
    "These points are sampled from the archived fitted circle. A near-zero orthogonal residual is expected. They are not the unpublished detector measurements behind the 0.490 px mean residual.",
  "atmospheric-edge": "New dark-to-bright detector candidates on the working raster. Not the archived detector set.",
  "cloud-boundary": "A later bright rise. A different sample set from the outer edge and from the archived curve.",
  visitor: "Samples placed in this laboratory. Not historical measurements.",
  all: "Every loaded sample in the interval, still one shared set for all three curves.",
} as const;

export const BROKEN_CIRCLE_BOUNDARY =
  "A fitted image-plane curve does not decide whether a surface is concave. The same bright edge can be a convex silhouette, an atmospheric boundary, a cloud, or a bent lens. This laboratory does not infer physical Earth concavity.";

export const DISTINCTIONS = [
  {
    id: "surface",
    title: "Physical surface curvature",
    body: "The curvature of a declared solid, in inverse length. On the synthetic sphere it is 1/R and it does not change when the lens changes.",
  },
  {
    id: "silhouette",
    title: "Projected silhouette curvature",
    body: "The curvature of the outline in the photograph, in inverse pixels. Altitude, aim, and focal length change it even when the solid is the same sphere.",
  },
  {
    id: "atmosphere",
    title: "Atmospheric optical boundary",
    body: "A bright edge in the picture that may be airglow or haze. It is not the solid limb unless a ray model says so. No such ray is run here.",
  },
  {
    id: "cloud",
    title: "Cloud boundary",
    body: "A later bright rise inside the atmosphere. It is a different sample set from the outer edge.",
  },
  {
    id: "lens",
    title: "Lens distortion",
    body: "A radial bend of the recorded pixels. It changes the image curve and leaves the declared solid radius alone.",
  },
] as const;

function stats(values: number[]): ResidualReport {
  if (!values.length) return { rms: 0, max: 0, count: 0 };
  let sum = 0;
  let max = 0;
  for (const value of values) {
    const mag = Math.abs(value);
    sum += mag * mag;
    max = Math.max(max, mag);
  }
  return { rms: Math.sqrt(sum / values.length), max, count: values.length };
}

export function clipInterval(points: XY[], x0: number, x1: number): XY[] {
  const lo = Math.min(x0, x1);
  const hi = Math.max(x0, x1);
  return points.filter((point) => point.x >= lo && point.x <= hi);
}

export function circleOrthogonal(point: XY, model: CircleModel): number {
  return Math.abs(Math.hypot(point.x - model.cx, point.y - model.cy) - model.r);
}

export function parabolaOrthogonal(point: XY, model: ParabolaModel): number {
  let x = point.x;
  for (let i = 0; i < 16; i++) {
    const y = model.a * x * x + model.b * x + model.c;
    const yp = 2 * model.a * x + model.b;
    const ypp = 2 * model.a;
    const f = point.x - x + (point.y - y) * yp;
    const fp = -1 - yp * yp + (point.y - y) * ypp;
    if (Math.abs(fp) < 1e-14) break;
    x -= f / fp;
  }
  const y = model.a * x * x + model.b * x + model.c;
  return Math.hypot(point.x - x, point.y - y);
}

function ellipseFrame(point: XY, model: EllipseModel): XY {
  const cos = Math.cos(model.theta);
  const sin = Math.sin(model.theta);
  const dx = point.x - model.cx;
  const dy = point.y - model.cy;
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

export function ellipseOrthogonal(point: XY, model: EllipseModel): number {
  const local = ellipseFrame(point, model);
  let t = Math.atan2(local.y / Math.max(model.b, 1e-9), local.x / Math.max(model.a, 1e-9));
  for (let i = 0; i < 16; i++) {
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const ex = model.a * ct;
    const ey = model.b * st;
    const dxdt = -model.a * st;
    const dydt = model.b * ct;
    const rx = local.x - ex;
    const ry = local.y - ey;
    const f = rx * dxdt + ry * dydt;
    const fp = -(dxdt * dxdt + dydt * dydt) + rx * -ex + ry * -ey;
    if (Math.abs(fp) < 1e-14) break;
    t -= f / fp;
  }
  const ex = model.a * Math.cos(t);
  const ey = model.b * Math.sin(t);
  return Math.hypot(local.x - ex, local.y - ey);
}

export function conicToEllipse(A: number, B: number, C: number, D: number, E: number, F: number): EllipseModel | null {
  const disc = B * B - 4 * A * C;
  if (!(disc < -1e-12)) return null;
  const cx = (2 * C * D - B * E) / disc;
  const cy = (2 * A * E - B * D) / disc;
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
  const theta = 0.5 * Math.atan2(B, A - C);
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const ap = A * cos * cos + B * sin * cos + C * sin * sin;
  const cp = A * sin * sin - B * sin * cos + C * cos * cos;
  const fp = A * cx * cx + B * cx * cy + C * cy * cy + D * cx + E * cy + F;
  if (ap * fp >= 0 || cp * fp >= 0) return null;
  let a = Math.sqrt(-fp / ap);
  let b = Math.sqrt(-fp / cp);
  let spin = theta;
  if (b > a) {
    const swap = a;
    a = b;
    b = swap;
    spin += Math.PI / 2;
  }
  if (!(a > 0) || !(b > 0)) return null;
  return { mode: "ellipse", cx, cy, a, b, theta: spin };
}

function ellipseSigned(point: XY, model: EllipseModel): number {
  const local = ellipseFrame(point, model);
  const inside = (local.x * local.x) / (model.a * model.a) + (local.y * local.y) / (model.b * model.b) <= 1;
  const distance = ellipseOrthogonal(point, model);
  return inside ? -distance : distance;
}

export function fitEllipse(points: XY[]): EllipseModel | null {
  return attemptEllipse(points).model;
}

export function attemptEllipse(points: XY[]): { model: EllipseModel | null; status: "converged" | "failed"; reason: string } {
  if (points.length < 6) return { model: null, status: "failed", reason: "Fewer than 6 samples." };
  let cx = 0;
  let cy = 0;
  for (const point of points) {
    cx += point.x;
    cy += point.y;
  }
  cx /= points.length;
  cy /= points.length;
  let reach = 1;
  for (const point of points) reach = Math.max(reach, Math.hypot(point.x - cx, point.y - cy));
  let current: EllipseModel = { mode: "ellipse", cx, cy, a: reach, b: Math.max(reach * 0.7, 1), theta: 0 };
  let reason = "Ellipse iteration limit reached.";
  for (let iter = 0; iter < 28; iter++) {
    const base = [current.cx, current.cy, current.a, current.b, current.theta];
    const residual = points.map((point) => ellipseSigned(point, current));
    const step = [0.2, 0.2, Math.max(current.a, 1) * 1e-4, Math.max(current.b, 1) * 1e-4, 1e-5];
    const columns: number[][] = [];
    for (let k = 0; k < 5; k++) {
      const trial = [...base];
      trial[k] = base[k]! + step[k]!;
      const model: EllipseModel = {
        mode: "ellipse",
        cx: trial[0]!,
        cy: trial[1]!,
        a: Math.max(Math.abs(trial[2]!), 1e-3),
        b: Math.max(Math.abs(trial[3]!), 1e-3),
        theta: trial[4]!,
      };
      columns.push(points.map((point, index) => (ellipseSigned(point, model) - residual[index]!) / step[k]!));
    }
    const normal = Array.from({ length: 5 }, () => new Array<number>(5).fill(0));
    const rhs = new Array<number>(5).fill(0);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        let sum = row === col ? 1e-8 : 0;
        for (let i = 0; i < points.length; i++) sum += columns[row]![i]! * columns[col]![i]!;
        normal[row]![col] = sum;
      }
      let sum = 0;
      for (let i = 0; i < points.length; i++) sum += columns[row]![i]! * residual[i]!;
      rhs[row] = sum;
    }
    const delta = solveLinear(normal, rhs);
    if (delta.length !== 5 || delta.some((value) => !Number.isFinite(value))) {
      reason = "Ellipse normal equations did not converge to a finite step.";
      break;
    }
    current = {
      mode: "ellipse",
      cx: base[0]! - delta[0]!,
      cy: base[1]! - delta[1]!,
      a: Math.max(Math.abs(base[2]! - delta[2]!), 1e-3),
      b: Math.max(Math.abs(base[3]! - delta[3]!), 1e-3),
      theta: base[4]! - delta[4]!,
    };
    if (Math.hypot(delta[0]!, delta[1]!, delta[2]!, delta[3]!, delta[4]!) < 1e-6) {
      reason = "converged";
      break;
    }
  }
  const rms = Math.sqrt(points.reduce((sum, point) => sum + ellipseOrthogonal(point, current) ** 2, 0) / points.length);
  if (!Number.isFinite(rms) || rms > Math.max(current.b, 1) * 0.05) {
    return {
      model: null,
      status: "failed",
      reason: reason === "converged" ? "Orthogonal residual stayed above the tolerance. The circle was not substituted." : `${reason} The circle was not substituted.`,
    };
  }
  return { model: current, status: "converged", reason: "converged" };
}

function lcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function resample(points: XY[], random: () => number): XY[] {
  return points.map(() => points[Math.floor(random() * points.length)]!);
}

function std(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1));
}

function parameterMap(kind: CurveKind, points: XY[]): Record<string, number> | null {
  if (points.length < 6) return null;
  if (kind === "circle") {
    const fit = fitCircle(points);
    if (![fit.model.cx, fit.model.cy, fit.model.r].every(Number.isFinite) || !(fit.model.r > 0)) return null;
    return { cx: fit.model.cx, cy: fit.model.cy, r: fit.model.r };
  }
  if (kind === "parabola") {
    const fit = fitParabola(points);
    if (![fit.model.a, fit.model.b, fit.model.c].every(Number.isFinite)) return null;
    return { a: fit.model.a, b: fit.model.b, c: fit.model.c };
  }
  const ellipse = attemptEllipse(points);
  if (!ellipse.model) return null;
  return { cx: ellipse.model.cx, cy: ellipse.model.cy, a: ellipse.model.a, b: ellipse.model.b, theta: ellipse.model.theta };
}

export function geometricDistance(kind: CurveKind, point: XY, params: Record<string, number>): number {
  if (kind === "circle") return circleOrthogonal(point, { mode: "circle", cx: params.cx!, cy: params.cy!, r: params.r! });
  if (kind === "parabola") return parabolaOrthogonal(point, { mode: "parabola", a: params.a!, b: params.b!, c: params.c! });
  return ellipseOrthogonal(point, { mode: "ellipse", cx: params.cx!, cy: params.cy!, a: params.a!, b: params.b!, theta: params.theta! });
}

function failedAttempt(kind: CurveKind, points: XY[], reason: string): CurveAttempt {
  const told = kind === "ellipse" && !reason.includes("not substituted") ? `${reason} The circle was not substituted.` : reason;
  return {
    kind,
    status: "failed",
    reason,
    orthogonal: null,
    parameters: [],
    bootstrapDraws: 0,
    bootstrapFailures: 0,
    bootstrapFailureFraction: 1,
    sampleCount: points.length,
    substituted: false,
  };
}

export function fitCurve(kind: CurveKind, points: XY[], draws = 24): CurveAttempt {
  if (points.length < 6) return failedAttempt(kind, points, "Fewer than 6 samples.");
  const ellipseAttempt = kind === "ellipse" ? attemptEllipse(points) : null;
  const base = parameterMap(kind, points);
  if (!base) {
    const reason = ellipseAttempt?.reason ?? (kind === "circle"
      ? "Circle normal equations did not converge to a finite radius. The ellipse was not used in its place."
      : "Parabola normal equations did not converge.");
    return failedAttempt(kind, points, reason);
  }
  const orthogonal = points.map((point) => geometricDistance(kind, point, base));
  const random = lcg(1729);
  const bags: Record<string, number[]> = {};
  for (const name of Object.keys(base)) bags[name] = [];
  let failures = 0;
  for (let i = 0; i < draws; i++) {
    const next = parameterMap(kind, resample(points, random));
    if (!next || Object.values(next).some((value) => !Number.isFinite(value))) {
      failures += 1;
      continue;
    }
    for (const name of Object.keys(base)) bags[name]!.push(next[name]!);
  }
  const nudged = points.map((point) => ({ x: point.x + 1, y: point.y }));
  const shifted = parameterMap(kind, nudged);
  const parameters = Object.entries(base).map(([name, value]) => ({
    name,
    value,
    bootstrapStd: std(bags[name] ?? []),
    sensitivity: shifted && Number.isFinite(shifted[name]) ? Math.abs(shifted[name]! - value) : Number.NaN,
  }));
  return {
    kind,
    status: "converged",
    reason: "converged",
    orthogonal: stats(orthogonal),
    parameters,
    bootstrapDraws: draws,
    bootstrapFailures: failures,
    bootstrapFailureFraction: draws ? failures / draws : 1,
    sampleCount: points.length,
    substituted: false,
  };
}

export function ellipseEvolute(model: EllipseModel, n = 72): XY[] {
  const cos = Math.cos(model.theta);
  const sin = Math.sin(model.theta);
  const points: XY[] = [];
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n;
    const local = ellipseEvoluteLocal(model.a, model.b, t);
    points.push({ x: model.cx + local.x * cos - local.y * sin, y: model.cy + local.x * sin + local.y * cos });
  }
  return points;
}

function ellipseEvoluteLocal(a: number, b: number, t: number): XY {
  const ct = Math.cos(t);
  const st = Math.sin(t);
  return {
    x: ((a * a - b * b) * ct * ct * ct) / a,
    y: ((b * b - a * a) * st * st * st) / b,
  };
}

/** κ(t) = ab / ((a sin t)^2 + (b cos t)^2)^(3/2), local parameter of the axis-aligned ellipse. */
export function ellipseCurvature(model: EllipseModel, t: number): number {
  const s = Math.sin(t);
  const c = Math.cos(t);
  return (model.a * model.b) / Math.pow(model.a * model.a * s * s + model.b * model.b * c * c, 1.5);
}

export function circleCurvature(radius: number): number {
  return 1 / radius;
}

export function parabolaCurvature(model: ParabolaModel, x: number): number {
  const slope = 2 * model.a * x + model.b;
  return Math.abs(2 * model.a) / Math.pow(1 + slope * slope, 1.5);
}

export function circleEvolute(model: CircleModel): XY {
  return { x: model.cx, y: model.cy };
}

export function normalAngleDeg(nx: number, ny: number): number {
  return ((Math.atan2(ny, nx) * 180) / Math.PI + 360) % 360;
}

export type SphereRig = {
  radiusKm: number;
  altitudeKm: number;
  focalPx: number;
  tiltDeg: number;
  yawDeg: number;
  k1: number;
  width: number;
  height: number;
  count: number;
};

export type SphereProjection = {
  points: XY[];
  physicalCurvaturePerKm: number;
  apparentRadiusPx: number;
  altitudeKm: number;
  centerDistanceKm: number;
  onAxis: boolean;
  concavity: "not-inferred";
  note: string;
};

/** Height above the surface is not the distance from the observer to the sphere's center. */
export function sphereCenterDistanceKm(radiusKm: number, altitudeKm: number): number {
  return radiusKm + altitudeKm;
}

/** On-axis pinhole radius of the tangent cone: f * R / sqrt(D^2 - R^2), D = R + altitude. */
export function analyticLimbRadiusPx(rig: Pick<SphereRig, "radiusKm" | "altitudeKm" | "focalPx">): number {
  const radius = Math.max(rig.radiusKm, 1e-6);
  const distance = sphereCenterDistanceKm(radius, Math.max(rig.altitudeKm, 1e-3));
  return rig.focalPx * (radius / Math.sqrt(distance * distance - radius * radius));
}

export function projectConvexLimb(rig: SphereRig): SphereProjection {
  const radius = Math.max(rig.radiusKm, 1e-6);
  const altitudeKm = Math.max(rig.altitudeKm, 1e-3);
  const distance = sphereCenterDistanceKm(radius, altitudeKm);
  const alpha = Math.asin(Math.min(0.999999, radius / distance));
  const tilt = (rig.tiltDeg * Math.PI) / 180;
  const yaw = (rig.yawDeg * Math.PI) / 180;
  const onAxis = rig.tiltDeg === 0 && rig.yawDeg === 0 && rig.k1 === 0;
  const ux = Math.sin(tilt);
  const uy = Math.cos(tilt) * Math.sin(yaw);
  const uz = Math.cos(tilt) * Math.cos(yaw);
  const helper = Math.abs(uz) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 };
  let e1x = helper.y * uz - helper.z * uy;
  let e1y = helper.z * ux - helper.x * uz;
  let e1z = helper.x * uy - helper.y * ux;
  const n1 = Math.hypot(e1x, e1y, e1z) || 1;
  e1x /= n1;
  e1y /= n1;
  e1z /= n1;
  const e2x = uy * e1z - uz * e1y;
  const e2y = uz * e1x - ux * e1z;
  const e2z = ux * e1y - uy * e1x;
  const cx = rig.width / 2;
  const cy = rig.height / 2;
  const scale = Math.min(rig.width, rig.height) / 2;
  const points: XY[] = [];
  const count = Math.max(12, rig.count);
  for (let i = 0; i < count; i++) {
    const phi = (2 * Math.PI * i) / count;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const rx = Math.cos(alpha) * ux + Math.sin(alpha) * (c * e1x + s * e2x);
    const ry = Math.cos(alpha) * uy + Math.sin(alpha) * (c * e1y + s * e2y);
    const rz = Math.cos(alpha) * uz + Math.sin(alpha) * (c * e1z + s * e2z);
    if (rz <= 1e-6) continue;
    let x = cx + (rig.focalPx * rx) / rz;
    let y = cy - (rig.focalPx * ry) / rz;
    const dx = (x - cx) / scale;
    const dy = (y - cy) / scale;
    const radial = 1 + rig.k1 * (dx * dx + dy * dy);
    x = cx + (x - cx) * radial;
    y = cy + (y - cy) * radial;
    if (x >= -20 && y >= -20 && x <= rig.width + 20 && y <= rig.height + 20) points.push({ x, y });
  }
  return {
    points,
    physicalCurvaturePerKm: 1 / radius,
    apparentRadiusPx: analyticLimbRadiusPx({ radiusKm: radius, altitudeKm, focalPx: rig.focalPx }),
    altitudeKm,
    centerDistanceKm: distance,
    onAxis,
    concavity: "not-inferred",
    note: "Observer altitude is the height above the surface. Distance to the sphere center is radius plus altitude, not the altitude. This is a perspective silhouette of a declared convex sphere. Image curvature is not the solid's curvature, and neither sign is a concavity finding.",
  };
}
