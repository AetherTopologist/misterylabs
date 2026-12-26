/**
 * Gradient-index rays for ISS031-E-123071.
 * The ray equation is d(r)/ds = p / n and d(p)/ds = ∇n, with p = n dr/ds.
 * N0 and H are illustrative. They are not a weather reconstruction and they are not fitted.
 */
import { solveLinear } from "../a17/kernel";
import { RESEARCH_SEAL } from "./provenance";
import {
  INVALID_PENALTY_PX,
  SPHERE_R_M,
  WEST_WITHHELD,
  WGS84_A_M,
  WGS84_F,
  cameraFrame,
  compareCameraModels,
  ecefToGeodetic,
  projectLonLat,
  type Landmark,
  type VacuumSpec,
  type Vec3,
} from "./vacuum";

const B_M = WGS84_A_M * (1 - WGS84_F);
export const STEP_POLICY = "Adaptive RK4. A step is accepted when a full step and two half steps agree to the tolerance. The accepted state is the pair of half steps.";

export type Profile =
  | { kind: "vacuum" }
  | { kind: "uniform"; n: number }
  | { kind: "exponential"; n0Units: number; scaleM: number; datum: "wgs84" | "sphere" }
  | { kind: "table"; knots: { heightM: number; n: number }[]; datum: "wgs84" | "sphere" };

export const REFERENCE_N0 = 280;
export const REFERENCE_SCALE_M = 8000;

export function referenceProfile(datum: "wgs84" | "sphere" = "wgs84"): Profile {
  return { kind: "exponential", n0Units: REFERENCE_N0, scaleM: REFERENCE_SCALE_M, datum };
}

export const ATMOSPHERE_BOUNDARY =
  "Atmospheric refraction is a known mechanism. These parameters are illustrative, not a reconstruction of the day, and they are not fitted to withheld landmarks. A smaller residual is not evidence of physical concavity, anomalous gravity, or nonstandard spacetime curvature. The camera and the raster registration stay unknown.";

type Medium = {
  n(r: Vec3): number;
  grad(r: Vec3): Vec3;
};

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
function hypot3(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z);
}
function unit(a: Vec3): Vec3 {
  const n = hypot3(a) || 1;
  return mul(a, 1 / n);
}

function heightAndUp(r: Vec3, datum: "wgs84" | "sphere"): { height: number; up: Vec3 } {
  if (datum === "sphere") {
    const radius = hypot3(r) || 1;
    return { height: radius - SPHERE_R_M, up: mul(r, 1 / radius) };
  }
  const geo = ecefToGeodetic(r);
  const lat = (geo.latDeg * Math.PI) / 180;
  const lon = (geo.lonDeg * Math.PI) / 180;
  return {
    height: geo.heightM,
    up: { x: Math.cos(lat) * Math.cos(lon), y: Math.cos(lat) * Math.sin(lon), z: Math.sin(lat) },
  };
}

function sampleLaw(profile: Profile, height: number): { n: number; dndh: number } {
  if (profile.kind === "vacuum") return { n: 1, dndh: 0 };
  if (profile.kind === "uniform") return { n: profile.n, dndh: 0 };
  if (profile.kind === "exponential") {
    const amp = profile.n0Units * 1e-6;
    const decay = Math.exp(-height / profile.scaleM);
    return { n: 1 + amp * decay, dndh: (-amp / profile.scaleM) * decay };
  }
  const knots = [...profile.knots].sort((a, b) => a.heightM - b.heightM);
  if (height <= knots[0]!.heightM) {
    const slope = knots.length > 1 ? (knots[1]!.n - knots[0]!.n) / (knots[1]!.heightM - knots[0]!.heightM) : 0;
    return { n: knots[0]!.n, dndh: slope };
  }
  for (let i = 1; i < knots.length; i++) {
    const lo = knots[i - 1]!;
    const hi = knots[i]!;
    if (height <= hi.heightM) {
      const t = (height - lo.heightM) / (hi.heightM - lo.heightM || 1);
      const slope = (hi.n - lo.n) / (hi.heightM - lo.heightM || 1);
      return { n: lo.n + t * (hi.n - lo.n), dndh: slope };
    }
  }
  return { n: knots[knots.length - 1]!.n, dndh: 0 };
}

export function refractiveIndex(profile: Profile, r: Vec3): number {
  if (profile.kind === "vacuum") return 1;
  if (profile.kind === "uniform") return profile.n;
  return sampleLaw(profile, heightAndUp(r, profile.datum).height).n;
}

export function mediumFromProfile(profile: Profile): Medium {
  return {
    n(r) {
      return refractiveIndex(profile, r);
    },
    grad(r) {
      if (profile.kind === "vacuum" || profile.kind === "uniform") return { x: 0, y: 0, z: 0 };
      const place = heightAndUp(r, profile.datum);
      return mul(place.up, sampleLaw(profile, place.height).dndh);
    },
  };
}

export function cartesianMedium(n0: number, gradient: Vec3): Medium {
  return {
    n(r) {
      return n0 + dot(gradient, r);
    },
    grad() {
      return gradient;
    },
  };
}

type Deriv = { dr: Vec3; dp: Vec3 };

function deriv(r: Vec3, p: Vec3, medium: Medium): Deriv {
  const n = medium.n(r) || 1;
  return { dr: mul(p, 1 / n), dp: medium.grad(r) };
}

function combine(a: Vec3, b: Vec3, c: Vec3, d: Vec3): Vec3 {
  return add(add(a, mul(b, 2)), add(mul(c, 2), d));
}

function rk4(r: Vec3, p: Vec3, medium: Medium, h: number): { r: Vec3; p: Vec3 } {
  const k1 = deriv(r, p, medium);
  const k2 = deriv(add(r, mul(k1.dr, h / 2)), add(p, mul(k1.dp, h / 2)), medium);
  const k3 = deriv(add(r, mul(k2.dr, h / 2)), add(p, mul(k2.dp, h / 2)), medium);
  const k4 = deriv(add(r, mul(k3.dr, h)), add(p, mul(k3.dp, h)), medium);
  return {
    r: add(r, mul(combine(k1.dr, k2.dr, k3.dr, k4.dr), h / 6)),
    p: add(p, mul(combine(k1.dp, k2.dp, k3.dp, k4.dp), h / 6)),
  };
}

export type IntegrateOptions = { tolM?: number; maxStepM?: number; minStepM?: number; maxSteps?: number; endpointM?: number };

function adapt(r: Vec3, p: Vec3, medium: Medium, h: number, tol: number, minStep: number): { r: Vec3; p: Vec3; h: number; used: number; err: number } {
  let step = h;
  for (let attempt = 0; attempt < 12; attempt++) {
    const full = rk4(r, p, medium, step);
    const mid = rk4(r, p, medium, step / 2);
    const half = rk4(mid.r, mid.p, medium, step / 2);
    const err = hypot3(sub(full.r, half.r));
    if (err <= tol || step <= minStep * 1.01) {
      const next = err < tol / 8 ? Math.min(step * 1.4, h * 4) : step;
      return { r: half.r, p: half.p, h: next, used: step, err };
    }
    step = Math.max(minStep, step / 2);
  }
  const fallback = rk4(r, p, medium, minStep);
  return { r: fallback.r, p: fallback.p, h: minStep, used: minStep, err: Number.POSITIVE_INFINITY };
}

export function integrateArc(origin: Vec3, direction: Vec3, medium: Medium, arcM: number, options: IntegrateOptions = {}): { position: Vec3; direction: Vec3; steps: number; minStepM: number; maxStepM: number } {
  const n0 = medium.n(origin) || 1;
  let r = origin;
  let p = mul(unit(direction), n0);
  let left = arcM;
  let steps = 0;
  let minStep = Number.POSITIVE_INFINITY;
  let maxStep = 0;
  let h = Math.min(options.maxStepM ?? 2000, arcM / 8 || 1);
  const tol = options.tolM ?? 1;
  const min = options.minStepM ?? 20;
  const cap = options.maxSteps ?? 8000;
  while (left > 1 && steps < cap) {
    const take = Math.min(h, left);
    const moved = adapt(r, p, medium, take, tol, min);
    r = moved.r;
    p = moved.p;
    left -= moved.used;
    steps += 1;
    minStep = Math.min(minStep, moved.used);
    maxStep = Math.max(maxStep, moved.used);
    h = Math.min(options.maxStepM ?? 8000, Math.max(min, moved.h));
  }
  const speed = hypot3(p) || 1;
  return { position: r, direction: mul(p, 1 / speed), steps, minStepM: minStep, maxStepM: maxStep };
}

function ellipsoidValue(r: Vec3, a: number, b: number): number {
  return (r.x * r.x + r.y * r.y) / (a * a) + (r.z * r.z) / (b * b) - 1;
}

function radiiOf(datum: "wgs84" | "sphere"): { a: number; b: number } {
  return datum === "sphere" ? { a: SPHERE_R_M, b: SPHERE_R_M } : { a: WGS84_A_M, b: B_M };
}

function chordHit(r0: Vec3, r1: Vec3, a: number, b: number): Vec3 | null {
  const f0 = ellipsoidValue(r0, a, b);
  const f1 = ellipsoidValue(r1, a, b);
  if (!(f0 > 0 && f1 <= 0)) return null;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    const point = add(r0, mul(sub(r1, r0), mid));
    if (ellipsoidValue(point, a, b) > 0) lo = mid;
    else hi = mid;
  }
  return add(r0, mul(sub(r1, r0), hi));
}

export type SurfaceTrace = {
  status: "converged" | "step-limit" | "missed";
  hit: Vec3 | null;
  endDirection: Vec3;
  steps: number;
  minStepM: number;
  maxStepM: number;
  arcM: number;
  samples: { position: Vec3; heightM: number }[];
  /** Relative drift of |r × n û|. Meaningful for a spherical profile. */
  invariantDrift: number;
  /** Absolute drift of |r × n û|, in meters. */
  invariantAbsoluteM: number;
};

export function traceToSurface(origin: Vec3, direction: Vec3, profile: Profile, options: IntegrateOptions = {}): SurfaceTrace {
  const datum = profile.kind === "vacuum" || profile.kind === "uniform" ? "wgs84" : profile.datum;
  const medium = mediumFromProfile(profile);
  const { a, b } = radiiOf(datum);
  const n0 = medium.n(origin) || 1;
  let r = origin;
  let p = mul(unit(direction), n0);
  const startMomentum = cross(r, p);
  const startL = hypot3(startMomentum) || 1;
  let maxDrift = 0;
  let steps = 0;
  let arc = 0;
  let minStep = Number.POSITIVE_INFINITY;
  let maxStep = 0;
  let h = Math.min(options.maxStepM ?? 4000, 4000);
  const tol = options.tolM ?? 2;
  const min = options.minStepM ?? 25;
  const cap = options.maxSteps ?? 2500;
  const samples: SurfaceTrace["samples"] = [{ position: r, heightM: heightAndUp(r, datum).height }];
  let sinceSample = 0;
  while (steps < cap) {
    const before = r;
    const moved = adapt(r, p, medium, h, tol, min);
    const hit = chordHit(before, moved.r, a, b);
    steps += 1;
    minStep = Math.min(minStep, moved.used);
    maxStep = Math.max(maxStep, moved.used);
    if (hit) {
      let outside = 0;
      let inside = moved.used;
      let state = { r: before, p };
      for (let refine = 0; refine < 16; refine++) {
        const mid = (outside + inside) / 2;
        const trial = rk4(before, p, medium, mid);
        if (ellipsoidValue(trial.r, a, b) > 0) {
          outside = mid;
          state = trial;
        } else inside = mid;
      }
      const landed = chordHit(state.r, rk4(before, p, medium, inside).r, a, b) ?? hit;
      const endN = medium.n(landed) || 1;
      const endDirection = unit(state.p);
      if (profile.kind === "exponential") {
        maxDrift = Math.max(maxDrift, Math.abs(hypot3(cross(landed, mul(endDirection, endN))) - startL) / startL);
      }
      const tracked = profile.kind === "exponential";
      return {
        status: "converged",
        hit: landed,
        endDirection,
        steps,
        minStepM: minStep,
        maxStepM: maxStep,
        arcM: arc + outside,
        samples: [...samples, { position: landed, heightM: heightAndUp(landed, datum).height }],
        invariantDrift: tracked ? maxDrift : Number.NaN,
        invariantAbsoluteM: tracked ? maxDrift * startL : Number.NaN,
      };
    }
    r = moved.r;
    p = moved.p;
    arc += moved.used;
    sinceSample += moved.used;
    const place = heightAndUp(r, datum);
    if (sinceSample > 20000) {
      samples.push({ position: r, heightM: place.height });
      sinceSample = 0;
    }
    const outward = dot(r, p);
    if (place.height > 160000 && outward > 0 && arc > 20000) {
      return { status: "missed", hit: null, endDirection: unit(p), steps, minStepM: minStep, maxStepM: maxStep, arcM: arc, samples, invariantDrift: Number.NaN, invariantAbsoluteM: Number.NaN };
    }
    if (arc > 8_000_000) break;
    h = Math.min(options.maxStepM ?? 8000, Math.max(min, moved.h));
    if (profile.kind === "exponential") {
      maxDrift = Math.max(maxDrift, Math.abs(hypot3(cross(r, p)) - startL) / startL);
    }
  }
  const tracked = profile.kind === "exponential";
  return { status: steps >= cap ? "step-limit" : "missed", hit: null, endDirection: unit(p), steps, minStepM: minStep, maxStepM: maxStep, arcM: arc, samples, invariantDrift: tracked ? maxDrift : Number.NaN, invariantAbsoluteM: tracked ? maxDrift * startL : Number.NaN };
}

function linearDirection(spec: VacuumSpec, uLin: number, vLin: number): Vec3 {
  const x = (uLin - spec.cx) / spec.focalPx;
  const y = (spec.cy - vLin) / spec.focalPx;
  const cam = cameraFrame(spec);
  return unit(add(add(mul(cam.right, x), mul(cam.up, y)), cam.forward));
}

function distort(spec: VacuumSpec, uLin: number, vLin: number): { u: number; v: number } {
  if (spec.k1 === 0) return { u: uLin, v: vLin };
  const scale = Math.min(spec.width, spec.height) / 2 || 1;
  const dx = (uLin - spec.cx) / scale;
  const dy = (vLin - spec.cy) / scale;
  const radial = 1 + spec.k1 * (dx * dx + dy * dy);
  return { u: spec.cx + (uLin - spec.cx) * radial, v: spec.cy + (vLin - spec.cy) * radial };
}

function linearOf(spec: VacuumSpec, goal: Vec3): { u: number; v: number } | null {
  const cam = cameraFrame(spec);
  const rel = sub(goal, cam.origin);
  const z = dot(rel, cam.forward);
  if (!(z > 1)) return null;
  const x = dot(rel, cam.right);
  const y = dot(rel, cam.up);
  return { u: spec.cx + spec.focalPx * (x / z), v: spec.cy - spec.focalPx * (y / z) };
}

export function pixelDirection(spec: VacuumSpec, u: number, v: number): Vec3 {
  return linearDirection(spec, u, v);
}

function localEastNorth(origin: Vec3, datum: "wgs84" | "sphere"): { east: Vec3; north: Vec3 } {
  const up = heightAndUp(origin, datum).up;
  let east = cross({ x: 0, y: 0, z: 1 }, up);
  if (hypot3(east) < 1e-8) east = { x: 1, y: 0, z: 0 };
  east = unit(east);
  return { east, north: unit(cross(up, east)) };
}

export type GrinProjection = {
  u: number;
  v: number;
  visible: boolean;
  status: SurfaceTrace["status"] | "not-attempted" | "unsolved";
  vacuumU: number;
  vacuumV: number;
  displacementPx: number;
  du: number;
  dv: number;
  bendingRad: number;
  rayBendRad: number;
  endpointM: number;
  iterations: number;
  reason: string;
};

function miss(vacuumU: number, vacuumV: number, status: GrinProjection["status"], reason: string): GrinProjection {
  return {
    u: Number.NaN,
    v: Number.NaN,
    visible: false,
    status,
    vacuumU,
    vacuumV,
    displacementPx: Number.NaN,
    du: Number.NaN,
    dv: Number.NaN,
    bendingRad: Number.NaN,
    rayBendRad: Number.NaN,
    endpointM: Number.NaN,
    iterations: 0,
    reason,
  };
}

export function projectGrin(lonDeg: number, latDeg: number, heightM: number, spec: VacuumSpec, profile: Profile, options: IntegrateOptions = {}): GrinProjection {
  const vacuum = projectLonLat(lonDeg, latDeg, heightM, spec);
  if (!vacuum.visible) return miss(vacuum.u, vacuum.v, "not-attempted", vacuum.reason);
  const datum = profile.kind === "vacuum" || profile.kind === "uniform" ? spec.datum : profile.datum;
  if ((profile.kind === "exponential" || profile.kind === "table") && profile.datum !== spec.datum) {
    return miss(vacuum.u, vacuum.v, "not-attempted", "The atmosphere datum and the camera datum differ.");
  }
  const goal = pointOnSurface(lonDeg, latDeg, heightM, datum);
  const frame = localEastNorth(goal, datum);
  const linear = linearOf(spec, goal);
  if (!linear) return miss(vacuum.u, vacuum.v, "not-attempted", "The landmark is behind the camera.");
  const aim = linearDirection(spec, linear.u, linear.v);
  if (profile.kind === "vacuum" || profile.kind === "uniform") {
    const traced = traceToSurface(cameraFrame(spec).origin, aim, profile, options);
    if (!traced.hit) return miss(vacuum.u, vacuum.v, traced.status, "The straight ray missed the surface.");
    const gap = sub(traced.hit, goal);
    const rayBend = Math.acos(Math.min(1, Math.max(-1, dot(unit(aim), unit(traced.endDirection)))));
    return {
      u: vacuum.u,
      v: vacuum.v,
      visible: true,
      status: "converged",
      vacuumU: vacuum.u,
      vacuumV: vacuum.v,
      displacementPx: 0,
      du: 0,
      dv: 0,
      bendingRad: 0,
      rayBendRad: rayBend,
      endpointM: Math.hypot(gap.x, gap.y, gap.z),
      iterations: 1,
      reason: profile.kind === "vacuum" ? "Vacuum rays are straight, so the plate matches the R2 projection." : "A uniform index does not bend the ray.",
    };
  }
  let uLin = linear.u;
  let vLin = linear.v;
  const accept = options.endpointM ?? 8;
  for (let iter = 0; iter < 8; iter++) {
    const traced = traceToSurface(cameraFrame(spec).origin, linearDirection(spec, uLin, vLin), profile, options);
    if (!traced.hit) break;
    const gap = sub(traced.hit, goal);
    const east = dot(gap, frame.east);
    const north = dot(gap, frame.north);
    const endpointM = Math.hypot(east, north);
    if (endpointM < accept) {
      const pix = distort(spec, uLin, vLin);
      const grinDir = linearDirection(spec, uLin, vLin);
      return {
        u: pix.u,
        v: pix.v,
        visible: true,
        status: "converged",
        vacuumU: vacuum.u,
        vacuumV: vacuum.v,
        displacementPx: Math.hypot(pix.u - vacuum.u, pix.v - vacuum.v),
        du: pix.u - vacuum.u,
        dv: pix.v - vacuum.v,
        bendingRad: Math.acos(Math.min(1, Math.max(-1, dot(unit(aim), unit(grinDir))))),
        rayBendRad: Math.acos(Math.min(1, Math.max(-1, dot(unit(grinDir), unit(traced.endDirection))))),
        endpointM,
        iterations: iter + 1,
        reason: "The boundary value met the landmark. The search was in linear plate coordinates, then the camera distortion was applied.",
      };
    }
    const step = 0.6;
    const right = residualAt(goal, frame, spec, profile, uLin + step, vLin, options);
    const up = residualAt(goal, frame, spec, profile, uLin, vLin + step, options);
    if (!right || !up) break;
    const delta = solveLinear(
      [[(right.east - east) / step, (up.east - east) / step], [(right.north - north) / step, (up.north - north) / step]],
      [-east, -north],
    );
    if (delta.length !== 2 || delta.some((value) => !Number.isFinite(value))) break;
    const gain = Math.min(1, 40 / (Math.hypot(delta[0]!, delta[1]!) || 1));
    uLin += delta[0]! * gain;
    vLin += delta[1]! * gain;
  }
  return miss(vacuum.u, vacuum.v, "unsolved", "The refracted ray did not meet the landmark.");
}

function residualAt(goal: Vec3, frame: { east: Vec3; north: Vec3 }, spec: VacuumSpec, profile: Profile, u: number, v: number, options: IntegrateOptions): { east: number; north: number } | null {
  const traced = traceToSurface(cameraFrame(spec).origin, linearDirection(spec, u, v), profile, options);
  if (!traced.hit) return null;
  const gap = sub(traced.hit, goal);
  return { east: dot(gap, frame.east), north: dot(gap, frame.north) };
}

function pointOnSurface(lonDeg: number, latDeg: number, heightM: number, datum: "wgs84" | "sphere"): Vec3 {
  if (datum === "sphere") {
    const lat = (latDeg * Math.PI) / 180;
    const lon = (lonDeg * Math.PI) / 180;
    const radius = SPHERE_R_M + heightM;
    return { x: radius * Math.cos(lat) * Math.cos(lon), y: radius * Math.cos(lat) * Math.sin(lon), z: radius * Math.sin(lat) };
  }
  return wgsPoint(lonDeg, latDeg, heightM);
}

function wgsPoint(lonDeg: number, latDeg: number, heightM: number): Vec3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const e2 = WGS84_F * (2 - WGS84_F);
  const sinLat = Math.sin(lat);
  const n = WGS84_A_M / Math.sqrt(1 - e2 * sinLat * sinLat);
  return {
    x: (n + heightM) * Math.cos(lat) * Math.cos(lon),
    y: (n + heightM) * Math.cos(lat) * Math.sin(lon),
    z: (n * (1 - e2) + heightM) * sinLat,
  };
}

export function angularMomentum(position: Vec3, direction: Vec3, n: number): number {
  return hypot3(cross(position, mul(unit(direction), n)));
}

export const ATMOSPHERE_CASES: { id: string; profile: Profile }[] = [
  { id: "vacuum", profile: { kind: "vacuum" } },
  { id: "reference", profile: referenceProfile("wgs84") },
  { id: "low", profile: { kind: "exponential", n0Units: 140, scaleM: 8000, datum: "wgs84" } },
  { id: "high", profile: { kind: "exponential", n0Units: 420, scaleM: 8000, datum: "wgs84" } },
  { id: "short-scale", profile: { kind: "exponential", n0Units: 280, scaleM: 6000, datum: "wgs84" } },
  { id: "tall-scale", profile: { kind: "exponential", n0Units: 280, scaleM: 10000, datum: "wgs84" } },
];

const TRACE_OPTIONS: IntegrateOptions = { tolM: 3, maxStepM: 5000 };

export function lockedCameras(points: Landmark[]) {
  return compareCameraModels(points, WEST_WITHHELD, 8).map((row) => ({
    id: row.id,
    spec: { ...row.report.spec },
    withheld: [...row.withheld],
    vacuumTrainRms: row.report.fitted.rms,
    vacuumHeldRms: row.report.withheld.rms,
  }));
}

export type AtmosphereRow = {
  name: string;
  withheld: boolean;
  visible: boolean;
  vacuumU: number;
  vacuumV: number;
  vacuumResidualPx: number;
  grinResidualPx: number;
  du: number;
  dv: number;
  displacementPx: number;
  bendingRad: number;
  rayBendRad: number;
  alongResidualPx: number;
  endpointM: number;
  iterations: number;
  status: string;
};

export type AtmosphereScore = {
  camera: string;
  atmosphere: string;
  n0Units: number | null;
  scaleM: number | null;
  withheld: string[];
  trainRms: number;
  heldRms: number;
  meanShiftPx: number;
  maxShiftPx: number;
  meanAlongPx: number;
  meanBendArcsec: number;
  meanRayBendArcsec: number;
  rows: AtmosphereRow[];
};

function rms(values: number[]): number {
  if (!values.length) return Number.NaN;
  return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
}

export function scoreAtmosphere(points: Landmark[], spec: VacuumSpec, profile: Profile, withheld: readonly string[], atmosphereId: string, cameraId: string): AtmosphereScore {
  const rows = points.map((point) => {
    const predicted = projectGrin(point.lon, point.lat, spec.elevationM, spec, profile, TRACE_OPTIONS);
    const vacuumResidualPx = predicted.visible || Number.isFinite(predicted.vacuumU)
      ? Math.hypot(point.x - predicted.vacuumU, point.y - predicted.vacuumV)
      : INVALID_PENALTY_PX;
    const grinResidualPx = predicted.visible ? Math.hypot(point.x - predicted.u, point.y - predicted.v) : INVALID_PENALTY_PX;
    const residualNorm = Math.hypot(point.x - predicted.vacuumU, point.y - predicted.vacuumV);
    const alongResidualPx = predicted.visible && residualNorm > 1
      ? (predicted.du * (point.x - predicted.vacuumU) + predicted.dv * (point.y - predicted.vacuumV)) / residualNorm
      : Number.NaN;
    return {
      name: point.name,
      withheld: withheld.includes(point.name),
      visible: predicted.visible,
      vacuumU: predicted.vacuumU,
      vacuumV: predicted.vacuumV,
      vacuumResidualPx: Number.isFinite(vacuumResidualPx) ? vacuumResidualPx : INVALID_PENALTY_PX,
      grinResidualPx,
      du: predicted.du,
      dv: predicted.dv,
      displacementPx: predicted.visible ? predicted.displacementPx : INVALID_PENALTY_PX,
      bendingRad: predicted.bendingRad,
      rayBendRad: predicted.rayBendRad,
      alongResidualPx,
      endpointM: predicted.endpointM,
      iterations: predicted.iterations,
      status: predicted.status,
    };
  });
  const visible = rows.filter((row) => row.visible);
  const train = rows.filter((row) => !row.withheld);
  const held = rows.filter((row) => row.withheld);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
  return {
    camera: cameraId,
    atmosphere: atmosphereId,
    n0Units: profile.kind === "exponential" ? profile.n0Units : null,
    scaleM: profile.kind === "exponential" ? profile.scaleM : null,
    withheld: [...withheld],
    trainRms: rms(train.map((row) => row.grinResidualPx)),
    heldRms: rms(held.map((row) => row.grinResidualPx)),
    meanShiftPx: mean(visible.map((row) => row.displacementPx)),
    maxShiftPx: visible.reduce((max, row) => Math.max(max, row.displacementPx), 0),
    meanAlongPx: mean(visible.map((row) => row.alongResidualPx).filter((value) => Number.isFinite(value))),
    meanBendArcsec: mean(visible.map((row) => row.bendingRad * 206265)),
    meanRayBendArcsec: mean(visible.map((row) => row.rayBendRad * 206265)),
    rows,
  };
}

export function atmosphereVerdict(score: AtmosphereScore): string {
  const small = score.maxShiftPx < 15 && score.trainRms > 80;
  const closing = small
    ? `The largest atmospheric image shift is ${score.maxShiftPx.toFixed(2)} px, while the training residual remains ${score.trainRms.toFixed(1)} px. Refraction at these parameters does not explain the landmark discrepancy.`
    : `The largest atmospheric image shift is ${score.maxShiftPx.toFixed(2)} px. Training residual ${score.trainRms.toFixed(1)} px, withheld ${score.heldRms.toFixed(1)} px.`;
  return `${score.camera} / ${score.atmosphere}. Image-plane bending averages ${score.meanBendArcsec.toFixed(2)} arcsec. Geometric ray bending averages ${score.meanRayBendArcsec.toFixed(1)} arcsec. The mean shift along the original residual is ${score.meanAlongPx.toFixed(2)} px. ${closing}`;
}

export function heightProfile(spec: VacuumSpec, profile: Profile, u: number, v: number) {
  const origin = cameraFrame(spec).origin;
  const trace = traceToSurface(origin, pixelDirection(spec, u, v), profile, TRACE_OPTIONS);
  return {
    status: trace.status,
    samples: trace.samples.map((sample) => ({
      rangeKm: hypot3(sub(sample.position, origin)) / 1000,
      heightKm: sample.heightM / 1000,
    })),
  };
}

export function atmosphereCsv(scores: AtmosphereScore[]): string {
  const header = ["camera", "atmosphere", "n0Units", "scaleM", "name", "role", "visible", "vacuumResidualPx", "grinResidualPx", "du", "dv", "displacementPx", "imageBendArcsec", "rayBendArcsec"];
  const lines = [header.join(",")];
  for (const score of scores) {
    for (const row of score.rows) {
      lines.push([
        score.camera,
        score.atmosphere,
        score.n0Units ?? "",
        score.scaleM ?? "",
        JSON.stringify(row.name),
        row.withheld ? "withheld" : "training",
        row.visible,
        row.vacuumResidualPx.toFixed(3),
        row.grinResidualPx.toFixed(3),
        Number.isFinite(row.du) ? row.du.toFixed(4) : "",
        Number.isFinite(row.dv) ? row.dv.toFixed(4) : "",
        Number.isFinite(row.displacementPx) ? row.displacementPx.toFixed(4) : "",
        Number.isFinite(row.bendingRad) ? (row.bendingRad * 206265).toFixed(3) : "",
        Number.isFinite(row.rayBendRad) ? (row.rayBendRad * 206265).toFixed(2) : "",
      ].join(","));
    }
  }
  return lines.join("\n");
}

export function atmosphereJson(scores: AtmosphereScore[]): string {
  return JSON.stringify({
    boundary: ATMOSPHERE_BOUNDARY,
    seal: RESEARCH_SEAL,
    stepPolicy: STEP_POLICY,
    note: "Camera parameters are the locked R2 solutions. Atmospheric parameters were not fitted. Image-plane bending is the change in arrival direction. Ray bending is the turn of the tangent along the path.",
    scores: scores.map((score) => ({ ...score, verdict: atmosphereVerdict(score) })),
  }, null, 2);
}

export const PIXEL_UNCERTAINTY_TARGET = 0.01;

export const RELEASE_UNCERTAINTIES = [
  "The 1440×960 working raster is not registered to the 4288×2848 EOL photograph.",
  "The four camera solutions are estimates. The extended model is degenerate.",
  "N0 and the scale height were not fitted, and they were not tuned to the residuals.",
  "The quoted image shift carries the integrator uncertainty reported beside it.",
  "Two Hollow Genius tests still look for EinsteinMask_Decimate013.glb and TeslaMask_Decimate010.glb. Those fixtures are absent and were not changed.",
];

export type SweepSetting = { tolM: number; maxStepM: number; endpointM: number };

export function convergenceSweep(lonDeg: number, latDeg: number, heightM: number, spec: VacuumSpec, profile: Profile, settings: SweepSetting[]) {
  return settings.map((setting) => {
    const predicted = projectGrin(lonDeg, latDeg, heightM, spec, profile, setting);
    return {
      tolM: setting.tolM,
      maxStepM: setting.maxStepM,
      endpointM: predicted.endpointM,
      iterations: predicted.iterations,
      status: predicted.status,
      u: predicted.u,
      v: predicted.v,
      du: predicted.du,
      dv: predicted.dv,
    };
  });
}

export function pixelSpan(rows: { u: number; v: number }[]): number {
  let span = 0;
  for (const a of rows) {
    for (const b of rows) span = Math.max(span, Math.hypot(a.u - b.u, a.v - b.v));
  }
  return span;
}

export function imagePlanePx(transverseM: number, rangeM: number, focalPx: number): number {
  return focalPx * transverseM / rangeM;
}

export function measureReversal(spec: VacuumSpec, profile: Profile, lonDeg: number, latDeg: number) {
  const goal = pointOnSurface(lonDeg, latDeg, spec.elevationM, spec.datum);
  const origin = cameraFrame(spec).origin;
  const direction = unit(sub(goal, origin));
  const forward = traceToSurface(origin, direction, profile, { tolM: 1, maxStepM: 2000 });
  if (!forward.hit) return null;
  const back = integrateArc(
    forward.hit,
    { x: -forward.endDirection.x, y: -forward.endDirection.y, z: -forward.endDirection.z },
    mediumFromProfile(profile),
    forward.arcM,
    { tolM: 1, maxStepM: 2000 },
  );
  const error = sub(back.position, origin);
  const positionM = hypot3(error);
  const alongM = dot(error, direction);
  const transverse = sub(error, mul(direction, alongM));
  const transverseM = hypot3(transverse);
  const rangeM = hypot3(sub(goal, origin));
  return {
    positionM,
    transverseM,
    alongM,
    rangeM,
    imagePx: imagePlanePx(transverseM, rangeM, spec.focalPx),
    boundPx: imagePlanePx(positionM, rangeM, spec.focalPx),
    statedBoundPx: imagePlanePx(80, rangeM, spec.focalPx),
    relativeDrift: forward.invariantDrift,
    absoluteDriftM: forward.invariantAbsoluteM,
  };
}

/** Spherical exponential conserves |r × p|. The same ray on WGS84 does not. */
export function sphereMomentum() {
  const origin = { x: SPHERE_R_M + 380000, y: 0, z: 20000 };
  const target = { x: SPHERE_R_M * Math.cos(0.35), y: SPHERE_R_M * Math.sin(0.35), z: 0 };
  const direction = unit(sub(target, origin));
  const forward = traceToSurface(origin, direction, referenceProfile("sphere"), { tolM: 2, maxStepM: 4000 });
  return { status: forward.status, relative: forward.invariantDrift, absoluteM: forward.invariantAbsoluteM };
}

export function wgs84Audit() {
  const heightM = 1250;
  const point = wgsPoint(-76.5, 43.2, heightM);
  const back = ecefToGeodetic(point);
  const surface = sampleLaw(referenceProfile("wgs84"), 0);
  const scale = sampleLaw(referenceProfile("wgs84"), REFERENCE_SCALE_M);
  const gradient = mediumFromProfile(referenceProfile("wgs84")).grad(point);
  const up = heightAndUp(point, "wgs84").up;
  const radial = unit(point);
  const gradNorm = hypot3(gradient) || 1;
  return {
    heightErrorM: back.heightM - heightM,
    lonErrorDeg: back.lonDeg + 76.5,
    latErrorDeg: back.latDeg - 43.2,
    nSurface: surface.n,
    dndhSurface: surface.dndh,
    nScaleHeight: scale.n,
    gradientUp: dot(gradient, up) / gradNorm,
    upVersusRadius: dot(up, radial),
  };
}

export function fullDisplacement(score: AtmosphereScore, uncertaintyPx: number) {
  return {
    seal: RESEARCH_SEAL,
    uncertainties: RELEASE_UNCERTAINTIES,
    uncertaintyPx,
    targetPx: PIXEL_UNCERTAINTY_TARGET,
    parametersFitted: false,
    camera: score.camera,
    atmosphere: score.atmosphere,
    n0Units: score.n0Units,
    scaleM: score.scaleM,
    withheld: score.withheld,
    rows: score.rows.map((row) => ({
      name: row.name,
      withheld: row.withheld,
      du: row.du,
      dv: row.dv,
      displacementPx: row.displacementPx,
      endpointM: row.endpointM,
      iterations: row.iterations,
      status: row.status,
    })),
  };
}

export function grinProvider(spec: VacuumSpec, profile: Profile) {
  return {
    id: profile.kind === "vacuum" ? "vacuum-transport" : "grin-transport",
    kind: profile.kind === "vacuum" ? "vacuum" as const : "grin" as const,
    project(lon: number, lat: number, heightM: number) {
      const predicted = projectGrin(lon, lat, heightM, spec, profile, TRACE_OPTIONS);
      return { u: predicted.u, v: predicted.v, visible: predicted.visible, reason: predicted.reason };
    },
  };
}

