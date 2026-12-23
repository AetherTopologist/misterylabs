/**
 * Monge's calibration bench.
 * Three graphs z = h(x, y), projected by a real camera. Curvature comes from monge().
 * Image-plane distortion comes from the projection Jacobian and the R2B singular frame.
 * This is not a reproduction of a published perception experiment.
 */
import { monge } from "./kernel";
import { ellipsePoint, singularFrame, type Mat2 } from "./tissot";

export type CapKind = "convex" | "concave" | "plane";
export type ProjectionKind = "perspective" | "orthographic";
export type TextureKind = "checker" | "dots" | "graticule";
export type ShadeKind = "texture" | "shaded";
export type IndicatrixScale = "absolute" | "normalized";

export type CalibrationSpec = {
  cap: CapKind;
  projection: ProjectionKind;
  /** Camera distance from the origin, in the same object units as the aperture. */
  distance: number;
  /** Pinhole focal length. Image coordinate u = f x_cam / z_cam. Not the camera distance. */
  focal: number;
  /** Orthographic scale, image units per object unit. Independent of distance and focal length. */
  magnification: number;
  /** Camera tilt in the yz plane, degrees. Zero looks along −z from (0, 0, distance). */
  angleDeg: number;
  /** Sphere radius. Plane ignores it. Mean curvature magnitude is 1/R. */
  radius: number;
  /** Disk radius of the reference aperture. Matched across the three surfaces. */
  aperture: number;
  texture: TextureKind;
  /** Cells across the diameter. Coordinate steps and geodesic steps both use this count. */
  density: number;
  shade: ShadeKind;
  wireframe: boolean;
  normals: boolean;
  indicatrices: boolean;
  axes: boolean;
  indicatrixScale: IndicatrixScale;
  /** Absolute: object-length of the reference circle. Normalized: major axis in screen pixels. */
  indicatrixRadius: number;
  compare: boolean;
  /** Screen pixels per image unit. Display only. It is not focal length and not distance. */
  displayGain: number;
};

export const SENSOR_HALF = 1;

export const TODD_2007 = {
  authors: "Todd, Thaler, Dijkstra, Koenderink, and Kappers",
  year: 2007,
  title: "The effects of viewing angle, camera angle, and sign of surface curvature on the perception of three-dimensional shape from texture",
  journal: "Journal of Vision",
  volume: "7(12):9",
  doi: "10.1167/7.12.9",
  url: "https://doi.org/10.1167/7.12.9",
};

export const HILL_BRUCE_1993 = {
  authors: "Hill and Bruce",
  year: 1993,
  title: "Independent effects of lighting, orientation, and stereopsis on the hollow-face illusion",
  journal: "Perception",
  volume: "22, 887–897",
  doi: "10.1068/p220887",
  url: "https://doi.org/10.1068/p220887",
};

export const HILL_JOHNSTON_2007 = {
  authors: "Hill and Johnston",
  year: 2007,
  title: "The hollow-face illusion: Object-specific knowledge, general assumptions or properties of the stimulus?",
  journal: "Perception",
  volume: "36(2), 199–223",
  doi: "10.1068/p5523",
  url: "https://doi.org/10.1068/p5523",
};

export const CALIBRATION_LIMIT =
  "This bench does not reproduce those experiments. The surfaces are a spherical cap pair and a plane, under an ideal pinhole or an orthographic camera. They are not the published stimulus geometry, lighting, or viewing distances. No perception trial is recorded here. Hollow Genius is untouched.";

export const CALIBRATION_DEFAULTS: CalibrationSpec = {
  cap: "convex",
  projection: "perspective",
  distance: 6,
  focal: 4,
  magnification: 0.67,
  angleDeg: 0,
  radius: 2,
  aperture: 1,
  texture: "checker",
  density: 8,
  shade: "shaded",
  wireframe: false,
  normals: false,
  indicatrices: true,
  axes: true,
  indicatrixScale: "absolute",
  indicatrixRadius: 0.18,
  compare: true,
  displayGain: 150,
};

export type CurvatureTruth = { H: number; K: number; k1: number; k2: number; h: number };
export type ImageDistortion = {
  sigmaMax: number;
  sigmaMin: number;
  anisotropy: number;
  areaScale: number;
  principalDeg: number;
  majorX: number;
  majorY: number;
  minorX: number;
  minorY: number;
  det: number;
};
export type Projection = { u: number; v: number; depth: number; valid: boolean };
export type SurfacePoint = { x: number; y: number; h: number; hx: number; hy: number; hxx: number; hxy: number; hyy: number };

export type ResolvedCalibration = CalibrationSpec & {
  effectiveRadius: number;
  radiusNote: string | null;
  fovDeg: number;
};

export type AmbiguityReport = {
  x: number;
  y: number;
  /** On-axis orthographic convex versus concave. Zero means the images coincide. */
  axisOrthographic: number;
  /** On-axis perspective at this focal length, distance, and relief. */
  axisPerspective: number;
  /** Same perspective with the camera moved out to distance 80. Similar, not identical. */
  farPerspective: number;
  /** Orthographic at 40°. Opposing depths do not coincide once the view is tilted. */
  tiltedOrthographic: number;
  /** Convex versus concave under the controls as they stand. */
  current: number | null;
};

export type CalibrationSummary = {
  resolved: ResolvedCalibration;
  truth: CurvatureTruth;
  image: ImageDistortion | null;
  ambiguity: AmbiguityReport;
  textureNote: string;
  cameraNote: string;
  ambiguityNote: string;
};

export type CalibrationProbe = {
  cap: CapKind;
  x: number;
  y: number;
  truth: CurvatureTruth;
  image: ImageDistortion | null;
  screenX: number;
  screenY: number;
};

export type Panel = {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  gain: number;
  cap: CapKind;
  title: string;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function focalFromFov(fovDeg: number): number {
  const half = clamp(fovDeg, 2, 170) * Math.PI / 360;
  return SENSOR_HALF / Math.tan(half);
}

export function fovFromFocal(focal: number): number {
  return 2 * Math.atan(SENSOR_HALF / Math.max(focal, 1e-6)) * 180 / Math.PI;
}

export function opposingCap(cap: CapKind): CapKind {
  if (cap === "convex") return "concave";
  if (cap === "concave") return "convex";
  return "plane";
}

export function resolveCalibration(input: CalibrationSpec): ResolvedCalibration {
  const aperture = clamp(finite(input.aperture, 1), 0.05, 10);
  let radius = clamp(finite(input.radius, 2), 0.05, 100);
  let radiusNote: string | null = null;
  if (input.cap !== "plane" && radius <= aperture) {
    const requested = radius;
    radius = aperture + 1e-3;
    radiusNote = `Requested radius ${requested.toFixed(3)} does not clear the aperture ${aperture.toFixed(3)}. Effective radius is ${radius.toFixed(3)}.`;
  }
  const focal = clamp(finite(input.focal, 4), 0.05, 100);
  const density = Math.round(clamp(finite(input.density, 8), 2, 24));
  const scale = input.indicatrixScale === "normalized" ? "normalized" : "absolute";
  return {
    ...input,
    cap: input.cap === "concave" || input.cap === "plane" ? input.cap : "convex",
    projection: input.projection === "orthographic" ? "orthographic" : "perspective",
    texture: input.texture === "dots" || input.texture === "graticule" ? input.texture : "checker",
    shade: input.shade === "texture" ? "texture" : "shaded",
    indicatrixScale: scale,
    distance: clamp(finite(input.distance, 6), 0.2, 1000),
    focal,
    magnification: clamp(finite(input.magnification, 0.67), 0.01, 20),
    angleDeg: clamp(finite(input.angleDeg, 0), -75, 75),
    radius,
    aperture,
    density,
    indicatrixRadius: scale === "normalized"
      ? clamp(finite(input.indicatrixRadius, 22), 6, 80)
      : clamp(finite(input.indicatrixRadius, 0.18), 0.01, 2),
    displayGain: clamp(finite(input.displayGain, 210), 20, 600),
    effectiveRadius: radius,
    radiusNote,
    fovDeg: fovFromFocal(focal),
  };
}

function finite(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Height of the reference graph. The rim is z = 0. A convex apex faces the camera. */
export function surfaceSample(cap: CapKind, x: number, y: number, radius: number, aperture: number): SurfacePoint | null {
  if (x * x + y * y > aperture * aperture + 1e-10) return null;
  if (cap === "plane") {
    return { x, y, h: 0, hx: 0, hy: 0, hxx: 0, hxy: 0, hyy: 0 };
  }
  const R = radius;
  const rim = Math.sqrt(Math.max(0, R * R - aperture * aperture));
  const s = Math.sqrt(Math.max(0, R * R - x * x - y * y));
  if (s <= 1e-8) return null;
  const sign = cap === "convex" ? 1 : -1;
  const s3 = s * s * s;
  return {
    x,
    y,
    h: sign * (s - rim),
    hx: sign * (-x / s),
    hy: sign * (-y / s),
    hxx: sign * (-(R * R - y * y) / s3),
    hxy: sign * (-(x * y) / s3),
    hyy: sign * (-(R * R - x * x) / s3),
  };
}

/** Camera-facing Monge curvature. Convex cap: H = +1/R. Concave cap: H = −1/R. Plane: 0. */
export function groundTruth(spec: CalibrationSpec, x: number, y: number): CurvatureTruth | null {
  const resolved = resolveCalibration(spec);
  const sample = surfaceSample(resolved.cap, x, y, resolved.effectiveRadius, resolved.aperture);
  if (!sample) return null;
  const m = monge(sample.hx, sample.hy, sample.hxx, sample.hxy, sample.hyy, 1);
  return { H: m.H, K: m.K, k1: m.k1, k2: m.k2, h: sample.h };
}

function trig(angleDeg: number): { s: number; c: number } {
  const a = angleDeg * Math.PI / 180;
  return { s: Math.sin(a), c: Math.cos(a) };
}

/** Project an arbitrary object point. v is up. Depth is positive in front of the camera. */
export function projectWorld(spec: CalibrationSpec, x: number, y: number, z: number): Projection {
  const resolved = resolveCalibration(spec);
  const { s, c } = trig(resolved.angleDeg);
  const xc = x;
  const yc = y * c - z * s;
  const depth = resolved.distance - y * s - z * c;
  if (resolved.projection === "orthographic") {
    return { u: resolved.magnification * xc, v: resolved.magnification * yc, depth, valid: Number.isFinite(depth) };
  }
  if (!(depth > 1e-4)) return { u: 0, v: 0, depth, valid: false };
  return { u: resolved.focal * xc / depth, v: resolved.focal * yc / depth, depth, valid: true };
}

export function project(spec: CalibrationSpec, x: number, y: number): Projection | null {
  const resolved = resolveCalibration(spec);
  const sample = surfaceSample(resolved.cap, x, y, resolved.effectiveRadius, resolved.aperture);
  if (!sample) return null;
  return projectWorld(resolved, sample.x, sample.y, sample.h);
}

/** ∂(u, v) / ∂(x, y) of the projected graph. */
export function parameterJacobian(spec: CalibrationSpec, x: number, y: number): Mat2 | null {
  const resolved = resolveCalibration(spec);
  const sample = surfaceSample(resolved.cap, x, y, resolved.effectiveRadius, resolved.aperture);
  if (!sample) return null;
  const { s, c } = trig(resolved.angleDeg);
  const xc = sample.x;
  const yc = sample.y * c - sample.h * s;
  const zc = resolved.distance - sample.y * s - sample.h * c;
  const xcX = 1;
  const xcY = 0;
  const ycX = -sample.hx * s;
  const ycY = c - sample.hy * s;
  const zcX = -sample.hx * c;
  const zcY = -s - sample.hy * c;
  if (resolved.projection === "orthographic") {
    const m = resolved.magnification;
    return { a: m * xcX, b: m * xcY, c: m * ycX, d: m * ycY };
  }
  if (!(zc > 1e-4)) return null;
  const f = resolved.focal;
  const z2 = zc * zc;
  return {
    a: f * (xcX * zc - xc * zcX) / z2,
    b: f * (xcY * zc - xc * zcY) / z2,
    c: f * (ycX * zc - yc * zcX) / z2,
    d: f * (ycY * zc - yc * zcY) / z2,
  };
}

function tangentSpeeds(hx: number, hy: number): { e1x: number; e1y: number; e2x: number; e2y: number } {
  const rx = Math.hypot(1, hx);
  const t1x = 1 / rx;
  const t1z = hx / rx;
  const dot = hy * t1z;
  const rawX = -dot * t1x;
  const rawY = 1;
  const rawZ = hy - dot * t1z;
  const rn = Math.hypot(rawX, rawY, rawZ) || 1;
  return { e1x: t1x, e1y: 0, e2x: rawX / rn, e2y: rawY / rn };
}

/** Singular values of the projection in image units per unit arc length on the surface. */
export function imageMetric(spec: CalibrationSpec, x: number, y: number): ImageDistortion | null {
  const resolved = resolveCalibration(spec);
  const sample = surfaceSample(resolved.cap, x, y, resolved.effectiveRadius, resolved.aperture);
  const jac = parameterJacobian(resolved, x, y);
  if (!sample || !jac) return null;
  const t = tangentSpeeds(sample.hx, sample.hy);
  const metric: Mat2 = {
    a: jac.a * t.e1x + jac.b * t.e1y,
    b: jac.a * t.e2x + jac.b * t.e2y,
    c: jac.c * t.e1x + jac.d * t.e1y,
    d: jac.c * t.e2x + jac.d * t.e2y,
  };
  const frame = singularFrame(metric);
  return {
    sigmaMax: frame.sigmaMax,
    sigmaMin: frame.sigmaMin,
    anisotropy: frame.sigmaMin > 0 ? frame.sigmaMax / frame.sigmaMin : Number.POSITIVE_INFINITY,
    areaScale: Math.abs(frame.det),
    principalDeg: Math.atan2(frame.majorY, frame.majorX) * 180 / Math.PI,
    majorX: frame.majorX,
    majorY: frame.majorY,
    minorX: frame.minorX,
    minorY: frame.minorY,
    det: frame.det,
  };
}

export function coordinateStep(aperture: number, density: number): number {
  return (2 * aperture) / Math.max(2, Math.round(density));
}

/** Parity of the coordinate-uniform checker. Steps are equal in x and y, not in arc length. */
export function checkerParity(x: number, y: number, aperture: number, density: number): 0 | 1 {
  const step = coordinateStep(aperture, density);
  const i = Math.floor((x + aperture) / step);
  const j = Math.floor((y + aperture) / step);
  return ((i + j) & 1) as 0 | 1;
}

export function metricDots(spec: CalibrationSpec): { x: number; y: number }[] {
  const resolved = resolveCalibration(spec);
  const A = resolved.aperture;
  const n = resolved.density;
  if (resolved.cap === "plane") {
    const step = coordinateStep(A, n);
    const k = Math.ceil(A / step);
    const dots: { x: number; y: number }[] = [];
    for (let i = -k; i <= k; i++) {
      for (let j = -k; j <= k; j++) {
        const x = i * step;
        const y = j * step;
        if (x * x + y * y <= A * A + 1e-12) dots.push({ x, y });
      }
    }
    return dots;
  }
  const R = resolved.effectiveRadius;
  const psiRim = Math.asin(Math.min(1, A / R));
  const step = (2 * R * psiRim) / n;
  const dots = [{ x: 0, y: 0 }];
  const rings = Math.floor((R * psiRim) / step + 1e-9);
  for (let k = 1; k <= rings; k++) {
    const psi = (k * step) / R;
    const rho = R * Math.sin(psi);
    if (rho > A + 1e-9) break;
    const count = Math.max(6, Math.round((2 * Math.PI * rho) / step));
    for (let i = 0; i < count; i++) {
      const phi = (2 * Math.PI * i) / count;
      dots.push({ x: rho * Math.cos(phi), y: rho * Math.sin(phi) });
    }
  }
  return dots;
}

export function graticule(spec: CalibrationSpec): { x: number; y: number }[][] {
  const resolved = resolveCalibration(spec);
  const A = resolved.aperture;
  const lines: { x: number; y: number }[][] = [];
  if (resolved.cap === "plane") {
    const step = coordinateStep(A, resolved.density);
    const cells = resolved.density;
    for (let k = 0; k <= cells; k++) {
      const x = -A + k * step;
      const y = -A + k * step;
      lines.push(chord("x", x, A));
      lines.push(chord("y", y, A));
    }
    return lines;
  }
  const R = resolved.effectiveRadius;
  const psiRim = Math.asin(Math.min(1, A / R));
  const meridians = Math.max(4, Math.round(resolved.density / 2));
  const parallels = Math.max(2, Math.round(resolved.density / 2));
  for (let i = 0; i < meridians; i++) {
    const phi = (Math.PI * i) / meridians;
    const pts: { x: number; y: number }[] = [];
    for (let s = 0; s <= 36; s++) {
      const rho = -A + (2 * A * s) / 36;
      pts.push({ x: rho * Math.cos(phi), y: rho * Math.sin(phi) });
    }
    lines.push(pts);
  }
  for (let k = 1; k < parallels; k++) {
    const rho = R * Math.sin((psiRim * k) / parallels);
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 72; i++) {
      const phi = (2 * Math.PI * i) / 72;
      pts.push({ x: rho * Math.cos(phi), y: rho * Math.sin(phi) });
    }
    lines.push(pts);
  }
  return lines;
}

function chord(axis: "x" | "y", value: number, aperture: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const reach = Math.sqrt(Math.max(0, aperture * aperture - value * value));
  for (let s = 0; s <= 24; s++) {
    const t = -reach + (2 * reach * s) / 24;
    pts.push(axis === "x" ? { x: value, y: t } : { x: t, y: value });
  }
  return pts;
}

function separation(spec: CalibrationSpec, x: number, y: number): number | null {
  const a = project({ ...spec, cap: "convex" }, x, y);
  const b = project({ ...spec, cap: "concave" }, x, y);
  if (!a || !b || !a.valid || !b.valid) return null;
  return Math.hypot(a.u - b.u, a.v - b.v);
}

export function ambiguityReport(spec: CalibrationSpec): AmbiguityReport {
  const resolved = resolveCalibration(spec);
  const x = resolved.aperture * 0.45;
  const y = resolved.aperture * 0.15;
  const base: CalibrationSpec = resolved;
  return {
    x,
    y,
    axisOrthographic: separation({ ...base, projection: "orthographic", angleDeg: 0 }, x, y) ?? Number.NaN,
    axisPerspective: separation({ ...base, projection: "perspective", angleDeg: 0 }, x, y) ?? Number.NaN,
    farPerspective: separation({ ...base, projection: "perspective", angleDeg: 0, distance: 80 }, x, y) ?? Number.NaN,
    tiltedOrthographic: separation({ ...base, projection: "orthographic", angleDeg: 40 }, x, y) ?? Number.NaN,
    current: separation(base, x, y),
  };
}

export function summarize(spec: CalibrationSpec): CalibrationSummary {
  const resolved = resolveCalibration(spec);
  const truth = groundTruth(resolved, 0, 0) ?? { H: 0, K: 0, k1: 0, k2: 0, h: 0 };
  const image = imageMetric(resolved, 0, 0);
  const ambiguity = ambiguityReport(resolved);
  const textureNote = resolved.cap === "plane"
    ? "On the plane, equal coordinate steps and equal geodesic steps are the same texture."
    : "The checkerboard is uniform in the graph coordinates (x, y). The dots are spaced by geodesic distance on the cap. Those are different textures.";
  const cameraNote = resolved.projection === "perspective"
    ? `Perspective. Distance ${fmt(resolved.distance)} and focal length ${fmt(resolved.focal)} are separate. Equivalent field of view on a sensor of half-width ${SENSOR_HALF} is ${fmt(resolved.fovDeg, 1)}°. Changing distance does not change that field of view. Display gain ${fmt(resolved.displayGain, 0)} px per image unit is not a camera setting.`
    : `Orthographic. Magnification ${fmt(resolved.magnification)} does not use focal length or distance. Distance ${fmt(resolved.distance)} still moves a tilted camera, and it does not scale an on-axis orthographic image.`;
  const ambiguityNote =
    "The rim of both caps is at height zero, so the outline matches. Interior points of the convex and concave caps coincide under on-axis orthographic projection, because that camera discards depth. The same points do not coincide under perspective. A far perspective camera makes them similar, not identical. Tilt the orthographic camera and the opposing depths separate. Shading is a separate cue: these separations compare projected coordinates, not pixel brightness. The ambiguity is a viewing condition, not a universal identity.";
  return { resolved, truth, image, ambiguity, textureNote, cameraNote, ambiguityNote };
}

export function panelLayout(width: number, height: number, spec: CalibrationSpec): Panel[] {
  const resolved = resolveCalibration(spec);
  const margin = 12;
  const gap = 12;
  const stack = resolved.compare && width < 720;
  const boxes: { x: number; y: number; w: number; h: number; cap: CapKind }[] = [];
  if (!resolved.compare) {
    boxes.push({ x: margin, y: margin, w: width - margin * 2, h: height - margin * 2, cap: resolved.cap });
  } else if (stack) {
    const h = (height - margin * 2 - gap) / 2;
    boxes.push({ x: margin, y: margin, w: width - margin * 2, h, cap: resolved.cap });
    boxes.push({ x: margin, y: margin + h + gap, w: width - margin * 2, h, cap: opposingCap(resolved.cap) });
  } else {
    const w = (width - margin * 2 - gap) / 2;
    boxes.push({ x: margin, y: margin, w, h: height - margin * 2, cap: resolved.cap });
    boxes.push({ x: margin + w + gap, y: margin, w, h: height - margin * 2, cap: opposingCap(resolved.cap) });
  }
  return boxes.map((box) => ({
    ...box,
    cx: box.x + box.w / 2,
    cy: box.y + box.h / 2,
    gain: resolved.displayGain,
    title: panelTitle(box.cap, resolved.cap),
  }));
}

function panelTitle(cap: CapKind, primary: CapKind): string {
  const name = cap === "convex" ? "Convex cap" : cap === "concave" ? "Concave cap" : "Plane";
  if (cap === primary) return name;
  return cap === "plane" ? "Plane, no opposing relief" : `Opposing ${name.toLowerCase()}`;
}

export function probeCalibration(
  spec: CalibrationSpec,
  width: number,
  height: number,
  cssX: number,
  cssY: number,
): CalibrationProbe | null {
  const panels = panelLayout(width, height, spec);
  let best: CalibrationProbe | null = null;
  let bestD = 28 * 28;
  const n = 28;
  for (const panel of panels) {
    const local: CalibrationSpec = { ...resolveCalibration(spec), cap: panel.cap, compare: false };
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x = -local.aperture + (2 * local.aperture * c) / (n - 1);
        const y = -local.aperture + (2 * local.aperture * r) / (n - 1);
        if (x * x + y * y > local.aperture * local.aperture) continue;
        const hit = project(local, x, y);
        const truth = groundTruth(local, x, y);
        if (!hit || !hit.valid || !truth) continue;
        const sx = panel.cx + hit.u * panel.gain;
        const sy = panel.cy - hit.v * panel.gain;
        const d = (sx - cssX) ** 2 + (sy - cssY) ** 2;
        if (d < bestD) {
          bestD = d;
          best = { cap: panel.cap, x, y, truth, image: imageMetric(local, x, y), screenX: sx, screenY: sy };
        }
      }
    }
  }
  return best;
}

type Tri = {
  ax: number; ay: number; bx: number; by: number; cx: number; cy: number;
  depth: number;
  color: string;
  wire: boolean;
};

export function paintCalibration(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  spec: CalibrationSpec,
): void {
  const summary = summarize(spec);
  const resolved = summary.resolved;
  ctx.fillStyle = "#07090c";
  ctx.fillRect(0, 0, width, height);
  const panels = panelLayout(width, height, resolved);
  let drew = false;
  for (const panel of panels) {
    const local: CalibrationSpec = { ...resolved, cap: panel.cap, compare: false };
    ctx.save();
    ctx.beginPath();
    ctx.rect(panel.x, panel.y, panel.w, panel.h);
    ctx.clip();
    ctx.fillStyle = "#10161c";
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    const painted = paintPanel(ctx, panel, local);
    drew = drew || painted;
    ctx.restore();
    ctx.strokeStyle = "#2c3844";
    ctx.strokeRect(panel.x + 0.5, panel.y + 0.5, panel.w - 1, panel.h - 1);
    ctx.fillStyle = "#e6e1d6";
    ctx.font = "600 13px 'IBM Plex Sans', sans-serif";
    ctx.fillText(panel.title, panel.x + 10, panel.y + 20);
    ctx.fillStyle = "#8e98a3";
    ctx.font = "12px 'IBM Plex Sans', sans-serif";
    ctx.fillText(resolved.projection === "perspective" ? "Perspective" : "Orthographic", panel.x + 10, panel.y + 36);
  }
  if (!drew) {
    ctx.fillStyle = "#e6e1d6";
    ctx.font = "14px 'IBM Plex Sans', sans-serif";
    ctx.fillText("The camera is inside the relief. Increase distance.", 24, height / 2);
  }
}

function paintPanel(ctx: CanvasRenderingContext2D, panel: Panel, spec: CalibrationSpec): boolean {
  const resolved = resolveCalibration(spec);
  const A = resolved.aperture;
  const across = resolved.texture === "checker" ? resolved.density * 8 : Math.max(32, resolved.density * 4);
  const to = (u: number, v: number) => ({ x: panel.cx + u * panel.gain, y: panel.cy - v * panel.gain });
  const tris: Tri[] = [];
  const at = (x: number, y: number) => {
    const r2 = x * x + y * y;
    let px = x;
    let py = y;
    if (r2 > A * A) {
      const r = Math.sqrt(r2) || 1;
      px = (x / r) * A;
      py = (y / r) * A;
    }
    const sample = surfaceSample(resolved.cap, px, py, resolved.effectiveRadius, A);
    if (!sample) return null;
    const hit = projectWorld(resolved, px, py, sample.h);
    if (!hit.valid) return null;
    return { ...sample, ...hit, sx: to(hit.u, hit.v).x, sy: to(hit.u, hit.v).y };
  };
  for (let j = 0; j < across; j++) {
    const y0 = -A + (2 * A * j) / across;
    const y1 = -A + (2 * A * (j + 1)) / across;
    for (let i = 0; i < across; i++) {
      const x0 = -A + (2 * A * i) / across;
      const x1 = -A + (2 * A * (i + 1)) / across;
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      if (mx * mx + my * my > A * A) continue;
      const p00 = at(x0, y0);
      const p10 = at(x1, y0);
      const p11 = at(x1, y1);
      const p01 = at(x0, y1);
      if (!p00 || !p10 || !p11 || !p01) continue;
      const parity = checkerParity(mx, my, A, resolved.density);
      const light = resolved.shade === "shaded" ? shade((p00.hx + p11.hx) / 2, (p00.hy + p11.hy) / 2, resolved.angleDeg) : 1;
      const color = faceColor(resolved, parity, light);
      const depth = Math.min(p00.depth, p10.depth, p11.depth, p01.depth);
      tris.push({
        ax: p00.sx, ay: p00.sy, bx: p10.sx, by: p10.sy, cx: p11.sx, cy: p11.sy,
        depth, color, wire: resolved.wireframe,
      });
      tris.push({
        ax: p00.sx, ay: p00.sy, bx: p11.sx, by: p11.sy, cx: p01.sx, cy: p01.sy,
        depth, color, wire: resolved.wireframe,
      });
    }
  }
  tris.sort((p, q) => p.depth - q.depth);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.35;
  for (const tri of tris) {
    ctx.beginPath();
    ctx.moveTo(tri.ax, tri.ay);
    ctx.lineTo(tri.bx, tri.by);
    ctx.lineTo(tri.cx, tri.cy);
    ctx.closePath();
    ctx.fillStyle = tri.color;
    ctx.strokeStyle = tri.color;
    ctx.fill();
    ctx.stroke();
  }
  if (resolved.wireframe) {
    ctx.strokeStyle = "rgba(230,225,214,0.35)";
    ctx.lineWidth = 1;
    for (const tri of tris) {
      ctx.beginPath();
      ctx.moveTo(tri.ax, tri.ay);
      ctx.lineTo(tri.bx, tri.by);
      ctx.lineTo(tri.cx, tri.cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  if (resolved.texture === "checker") strokeLines(ctx, to, resolved, coordinateGrid(resolved), "rgba(12,16,20,0.72)");
  if (resolved.texture === "graticule") strokeLines(ctx, to, resolved, graticule(resolved), "rgba(230,225,214,0.8)");
  if (resolved.texture === "dots") {
    ctx.fillStyle = "#e6c36a";
    for (const dot of metricDots(resolved)) {
      const hit = project(resolved, dot.x, dot.y);
      const metric = imageMetric(resolved, dot.x, dot.y);
      if (!hit || !hit.valid || !metric) continue;
      const q = to(hit.u, hit.v);
      const step = resolved.cap === "plane"
        ? coordinateStep(A, resolved.density)
        : (2 * resolved.effectiveRadius * Math.asin(Math.min(1, A / resolved.effectiveRadius))) / resolved.density;
      const radius = Math.max(2.2, metric.sigmaMin * step * 0.18 * panel.gain);
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.min(radius, 14), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  strokeLines(ctx, to, resolved, [rim(A)], "#c4a46a");
  if (resolved.normals) paintNormals(ctx, to, resolved, A);
  if (resolved.indicatrices) paintIndicatrice(ctx, to, panel, resolved, A);
  return tris.length > 0;
}

function faceColor(spec: ResolvedCalibration, parity: 0 | 1, light: number): string {
  if (spec.texture === "checker") {
    const lightCell = parity === 0 ? [215, 199, 161] : [26, 39, 64];
    return mix(lightCell, light);
  }
  const base = spec.cap === "concave" ? [58, 86, 112] : spec.cap === "plane" ? [70, 78, 86] : [92, 78, 54];
  return mix(base, spec.shade === "shaded" ? light : 0.92);
}

function mix(rgb: number[], light: number): string {
  const s = clamp(light, 0.15, 1);
  return `rgb(${Math.round(rgb[0]! * s)}, ${Math.round(rgb[1]! * s)}, ${Math.round(rgb[2]! * s)})`;
}

function shade(hx: number, hy: number, angleDeg: number): number {
  const n = Math.hypot(hx, hy, 1);
  const { s, c } = trig(angleDeg);
  const ndot = (-hy / n) * s + (1 / n) * c;
  return 0.32 + 0.68 * Math.max(0, ndot);
}

function coordinateGrid(spec: ResolvedCalibration): { x: number; y: number }[][] {
  const step = coordinateStep(spec.aperture, spec.density);
  const lines: { x: number; y: number }[][] = [];
  for (let k = 0; k <= spec.density; k++) {
    const value = -spec.aperture + k * step;
    lines.push(chord("x", value, spec.aperture));
    lines.push(chord("y", value, spec.aperture));
  }
  return lines;
}

function rim(aperture: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 72; i++) {
    const phi = (2 * Math.PI * i) / 72;
    pts.push({ x: aperture * Math.cos(phi), y: aperture * Math.sin(phi) });
  }
  return pts;
}

function strokeLines(
  ctx: CanvasRenderingContext2D,
  to: (u: number, v: number) => { x: number; y: number },
  spec: CalibrationSpec,
  lines: { x: number; y: number }[][],
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.15;
  ctx.lineJoin = "round";
  for (const line of lines) {
    let open = false;
    ctx.beginPath();
    for (const p of line) {
      const hit = project(spec, p.x, p.y);
      if (!hit || !hit.valid) {
        open = false;
        continue;
      }
      const q = to(hit.u, hit.v);
      if (!open) {
        ctx.moveTo(q.x, q.y);
        open = true;
      } else ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
  }
}

function paintNormals(
  ctx: CanvasRenderingContext2D,
  to: (u: number, v: number) => { x: number; y: number },
  spec: ResolvedCalibration,
  aperture: number,
): void {
  ctx.strokeStyle = "#9fd0c3";
  ctx.lineWidth = 1.2;
  const len = aperture * 0.22;
  for (let i = 0; i < 8; i++) {
    const phi = (2 * Math.PI * i) / 8;
    const rho = i === 0 ? 0 : aperture * 0.55;
    const sample = surfaceSample(spec.cap, rho * Math.cos(phi), rho * Math.sin(phi), spec.effectiveRadius, aperture);
    if (!sample) continue;
    const n = Math.hypot(sample.hx, sample.hy, 1);
    const tip = projectWorld(
      spec,
      sample.x + len * (-sample.hx / n),
      sample.y + len * (-sample.hy / n),
      sample.h + len * (1 / n),
    );
    const base = projectWorld(spec, sample.x, sample.y, sample.h);
    if (!tip.valid || !base.valid) continue;
    const a = to(base.u, base.v);
    const b = to(tip.u, tip.v);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function paintIndicatrice(
  ctx: CanvasRenderingContext2D,
  to: (u: number, v: number) => { x: number; y: number },
  panel: Panel,
  spec: ResolvedCalibration,
  aperture: number,
): void {
  const sites = [
    { x: 0, y: 0 },
    { x: aperture * 0.55, y: 0 },
    { x: -aperture * 0.55, y: 0 },
    { x: 0, y: aperture * 0.55 },
    { x: 0, y: -aperture * 0.55 },
  ];
  ctx.lineWidth = 1.4;
  for (const site of sites) {
    const hit = project(spec, site.x, site.y);
    const metric = imageMetric(spec, site.x, site.y);
    if (!hit || !hit.valid || !metric || !(metric.sigmaMax > 0)) continue;
    const gain = spec.indicatrixScale === "normalized"
      ? spec.indicatrixRadius / (metric.sigmaMax * panel.gain)
      : spec.indicatrixRadius;
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const offset = ellipsePoint(metric, gain, (2 * Math.PI * i) / 36);
      const q = to(hit.u + offset.x, hit.v + offset.y);
      if (i === 0) ctx.moveTo(q.x, q.y);
      else ctx.lineTo(q.x, q.y);
    }
    ctx.closePath();
    ctx.strokeStyle = "#e6c36a";
    ctx.stroke();
    if (spec.axes) {
      const major = ellipsePoint(metric, gain, 0);
      const minor = ellipsePoint(metric, gain, Math.PI / 2);
      const east = to(hit.u + major.x, hit.v + major.y);
      const west = to(hit.u - major.x, hit.v - major.y);
      const north = to(hit.u + minor.x, hit.v + minor.y);
      const south = to(hit.u - minor.x, hit.v - minor.y);
      ctx.beginPath();
      ctx.moveTo(west.x, west.y);
      ctx.lineTo(east.x, east.y);
      ctx.moveTo(south.x, south.y);
      ctx.lineTo(north.x, north.y);
      ctx.stroke();
    }
  }
}

export function fmt(v: number, digits = 3): string {
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e4)) return v.toExponential(2);
  const p = 10 ** digits;
  return String(Math.round(v * p) / p);
}
