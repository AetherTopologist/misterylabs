/**
 * Experimental optical model for the plate.
 * The forward map sends an ideal point to the observed raster.
 * Coefficients other than zero are demonstrations, not a Zeiss calibration.
 * The principal point is whatever the caller passes. It is never inferred from the Earth limb.
 */
import { project, groundTruth, type CapKind } from "./calibration";
import { brownForward, brownIsIdeal, brownZero, type Brown, type XY } from "./kernel";
import { HISTORICAL_LOO_KM, MEASURED_LIMB, type KnownPlate } from "./provenance";
import { frameOf, type Camera, type Domain } from "./viewport";

export type OpticalFamily = "rectilinear" | "barrel" | "pincushion" | "mustache" | "tangential" | "film-scan";

export type Affine2 = { a: number; b: number; tx: number; c: number; d: number; ty: number };

export const IDENTITY_AFFINE: Affine2 = { a: 1, b: 0, tx: 0, c: 0, d: 1, ty: 0 };

export type OpticalAuthority = "rectilinear-assumption" | "experimental-demonstration" | "visitor-experimental";

export type PrincipalRole = "assumed-scan-center" | "assumed-other";

export type OpticalModel = {
  brown: Brown;
  fx: number;
  fy: number;
  affine: Affine2;
  family: OpticalFamily | "experimental";
  authority: OpticalAuthority;
  principalRole: PrincipalRole;
};

export const OPTICAL_FAMILIES: { id: OpticalFamily; label: string; detail: string }[] = [
  { id: "rectilinear", label: "Rectilinear", detail: "No radial or tangential term. An ideal pinhole, not a recovered calibration." },
  { id: "barrel", label: "Barrel", detail: "k1 negative. Magnification falls with radius, so a square bows outward." },
  { id: "pincushion", label: "Pincushion", detail: "k1 positive. Magnification rises with radius, so a square bows inward." },
  { id: "mustache", label: "Mustache", detail: "k1 and k2 fight. The radial displacement changes sign across the frame." },
  { id: "tangential", label: "Tangential", detail: "Decentering only. p1 and p2, with the radial terms at zero." },
  { id: "film-scan", label: "Film and scan", detail: "Anisotropic scale and a small shear. The lens terms stay zero." },
];

/** Normalized demonstration coefficients. k is not a published Zeiss value. */
const DEMO_K: Record<OpticalFamily, { k1: number; k2: number; k3: number; p1: number; p2: number; affine: Affine2 }> = {
  rectilinear: { k1: 0, k2: 0, k3: 0, p1: 0, p2: 0, affine: IDENTITY_AFFINE },
  barrel: { k1: -0.18, k2: 0, k3: 0, p1: 0, p2: 0, affine: IDENTITY_AFFINE },
  pincushion: { k1: 0.18, k2: 0, k3: 0, p1: 0, p2: 0, affine: IDENTITY_AFFINE },
  mustache: { k1: -0.8, k2: 1.1, k3: 0, p1: 0, p2: 0, affine: IDENTITY_AFFINE },
  tangential: { k1: 0, k2: 0, k3: 0, p1: 0.06, p2: -0.04, affine: IDENTITY_AFFINE },
  "film-scan": { k1: 0, k2: 0, k3: 0, p1: 0, p2: 0, affine: { a: 1.03, b: 0.015, tx: 0, c: 0, d: 0.97, ty: 0 } },
};

export function scanCenter(width: number, height: number): XY {
  return { x: width / 2, y: height / 2 };
}

export function affineIsIdentity(a: Affine2): boolean {
  return a.a === 1 && a.b === 0 && a.tx === 0 && a.c === 0 && a.d === 1 && a.ty === 0;
}

export function isIdentityModel(m: OpticalModel): boolean {
  return brownIsIdeal(m.brown) && m.fx === m.brown.scale && m.fy === m.brown.scale && affineIsIdentity(m.affine);
}

function principalRole(cx: number, cy: number, width: number, height: number): PrincipalRole {
  return Math.hypot(cx - width / 2, cy - height / 2) < 0.51 ? "assumed-scan-center" : "assumed-other";
}

export function familyModel(family: OpticalFamily, width: number, height: number, principal?: XY): OpticalModel {
  const demo = DEMO_K[family];
  const scale = Math.min(width, height) / 2;
  const c = principal ?? scanCenter(width, height);
  return {
    brown: { cx: c.x, cy: c.y, scale, k1: demo.k1, k2: demo.k2, k3: demo.k3, p1: demo.p1, p2: demo.p2 },
    fx: scale,
    fy: scale,
    affine: { ...demo.affine },
    family,
    authority: family === "rectilinear" ? "rectilinear-assumption" : "experimental-demonstration",
    principalRole: principalRole(c.x, c.y, width, height),
  };
}

export function assembleModel(args: {
  family: OpticalFamily | "experimental";
  brown: Brown;
  fx: number;
  fy: number;
  affine: Affine2;
  width: number;
  height: number;
}): OpticalModel {
  const matched = matchingFamily(args.brown, args.fx, args.fy, args.affine, args.width, args.height);
  const family = matched ?? "experimental";
  const ideal = brownIsIdeal(args.brown) && affineIsIdentity(args.affine) && args.fx === args.brown.scale && args.fy === args.brown.scale;
  return {
    brown: args.brown,
    fx: args.fx,
    fy: args.fy,
    affine: args.affine,
    family,
    authority: ideal ? "rectilinear-assumption" : family === "experimental" ? "visitor-experimental" : "experimental-demonstration",
    principalRole: principalRole(args.brown.cx, args.brown.cy, args.width, args.height),
  };
}

function close(a: number, b: number, eps = 1e-9): boolean {
  return Math.abs(a - b) <= eps;
}

export function matchingFamily(brown: Brown, fx: number, fy: number, affine: Affine2, width: number, height: number): OpticalFamily | null {
  const scale = Math.min(width, height) / 2;
  if (!close(brown.scale, scale) || !close(fx, scale) || !close(fy, scale)) return null;
  if (!close(brown.cx, width / 2) || !close(brown.cy, height / 2)) return null;
  for (const family of Object.keys(DEMO_K) as OpticalFamily[]) {
    const demo = DEMO_K[family];
    const sameK = (["k1", "k2", "k3", "p1", "p2"] as const).every((key) => close(brown[key], demo[key]));
    const sameA = (["a", "b", "tx", "c", "d", "ty"] as const).every((key) => close(affine[key], demo.affine[key]));
    if (sameK && sameA) return family;
  }
  return null;
}

function distort(x: number, y: number, b: Brown): XY {
  const r2 = x * x + y * y;
  const r4 = r2 * r2;
  const r6 = r4 * r2;
  const radial = 1 + b.k1 * r2 + b.k2 * r4 + b.k3 * r6;
  return {
    x: x * radial + 2 * b.p1 * x * y + b.p2 * (r2 + 2 * x * x),
    y: y * radial + b.p1 * (r2 + 2 * y * y) + 2 * b.p2 * x * y,
  };
}

/** Ideal plate point → observed raster point. Affine is about the principal point. */
export function opticalForward(p: XY, m: OpticalModel): XY {
  const b = m.brown;
  if (m.fx === b.scale && m.fy === b.scale && affineIsIdentity(m.affine)) return brownForward(p, b);
  const x = (p.x - b.cx) / m.fx;
  const y = (p.y - b.cy) / m.fy;
  const d = distort(x, y, b);
  const px = d.x * m.fx + b.cx;
  const py = d.y * m.fy + b.cy;
  const a = m.affine;
  return {
    x: a.a * (px - b.cx) + a.b * (py - b.cy) + b.cx + a.tx,
    y: a.c * (px - b.cx) + a.d * (py - b.cy) + b.cy + a.ty,
  };
}

function invertAffineAbout(p: XY, m: OpticalModel): XY | null {
  const a = m.affine;
  const det = a.a * a.d - a.b * a.c;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const x = p.x - m.brown.cx - a.tx;
  const y = p.y - m.brown.cy - a.ty;
  return {
    x: (a.d * x - a.b * y) / det + m.brown.cx,
    y: (-a.c * x + a.a * y) / det + m.brown.cy,
  };
}

/** Observed raster point → ideal plate point. Null when the map does not come back. */
export function opticalInverse(p: XY, m: OpticalModel, iters = 16): XY | null {
  if (isIdentityModel(m)) return { x: p.x, y: p.y };
  if (brownIsIdeal(m.brown) && m.fx === m.brown.scale && m.fy === m.brown.scale) return invertAffineAbout(p, m);
  let g = invertAffineAbout(p, m) ?? { x: p.x, y: p.y };
  let residual = Infinity;
  for (let k = 0; k < iters; k++) {
    const f = opticalForward(g, m);
    const eps = 1e-4;
    const fx = opticalForward({ x: g.x + eps, y: g.y }, m);
    const fy = opticalForward({ x: g.x, y: g.y + eps }, m);
    const j00 = (fx.x - f.x) / eps;
    const j10 = (fx.y - f.y) / eps;
    const j01 = (fy.x - f.x) / eps;
    const j11 = (fy.y - f.y) / eps;
    const det = j00 * j11 - j01 * j10;
    residual = Math.hypot(p.x - f.x, p.y - f.y);
    if (!Number.isFinite(det) || Math.abs(det) < 1e-14) return null;
    g = {
      x: g.x + (j11 * (p.x - f.x) - j01 * (p.y - f.y)) / det,
      y: g.y + (-j10 * (p.x - f.x) + j00 * (p.y - f.y)) / det,
    };
    if (residual < 1e-4) return g;
  }
  return residual < 0.05 ? g : null;
}

export function opticalJacobian(p: XY, m: OpticalModel): { j00: number; j01: number; j10: number; j11: number; det: number } {
  const eps = 1e-3;
  const f = opticalForward(p, m);
  const fx = opticalForward({ x: p.x + eps, y: p.y }, m);
  const fy = opticalForward({ x: p.x, y: p.y + eps }, m);
  const j00 = (fx.x - f.x) / eps;
  const j10 = (fx.y - f.y) / eps;
  const j01 = (fy.x - f.x) / eps;
  const j11 = (fy.y - f.y) / eps;
  return { j00, j01, j10, j11, det: j00 * j11 - j01 * j10 };
}

export function radialTangential(p: XY, m: OpticalModel): { radial: number; tangential: number } | null {
  const rx = p.x - m.brown.cx;
  const ry = p.y - m.brown.cy;
  const r = Math.hypot(rx, ry);
  if (!(r > 1e-6)) return null;
  const urx = rx / r;
  const ury = ry / r;
  const utx = -ury;
  const uty = urx;
  const j = opticalJacobian(p, m);
  const radial = Math.hypot(j.j00 * urx + j.j01 * ury, j.j10 * urx + j.j11 * ury);
  const tangential = Math.hypot(j.j00 * utx + j.j01 * uty, j.j10 * utx + j.j11 * uty);
  return { radial, tangential };
}

/**
 * Declared radius for the percentage readout and the sensitivity setpoints.
 * 0.70 of the Brown normalization radius (half the shorter frame side when the model is assembled that way).
 */
export const REFERENCE_RADIUS_FRACTION = 0.7;

/** Interior and boundary recovery of a synthetic feature. Not a claim about the film. */
export const ROUNDTRIP_TOLERANCE_PX = 1e-3;

export const SENSITIVITY_PERCENTS = [0.1, 0.5, 1, 2, 5] as const;

/**
 * The Jacobian below is a forward difference. The survey visits corners, edges, and an interior lattice.
 * A pass does not certify the open set between samples, and the difference can miss a fold narrower than its step.
 */
export const JACOBIAN_SAMPLE_NOTE =
  "Invertibility here is a sampled check, not a certificate. The samples are the four corners, an edge lattice, and an interior lattice. The Jacobian is a forward difference of 0.001 px. A passing sample does not prove the map between the samples, and a fold narrower than the step can be missed.";

/** Radial point displacement at the declared fraction of the normalization radius, in percent. Positive is outward. */
export function radialDisplacementPercent(m: OpticalModel, fraction = REFERENCE_RADIUS_FRACTION): number | null {
  const radius = fraction * m.brown.scale;
  if (!(radius > 1e-9) || !Number.isFinite(radius)) return null;
  const origin = { x: m.brown.cx, y: m.brown.cy };
  const p = { x: origin.x + radius, y: origin.y };
  const q = opticalForward(p, m);
  const urx = 1;
  const ury = 0;
  const radial = (q.x - p.x) * urx + (q.y - p.y) * ury;
  return (radial / radius) * 100;
}

/**
 * Pure k1 that produces `percent` radial displacement at the declared reference radius.
 * A sensitivity experiment. Not a historical lens tolerance, and not a Zeiss coefficient.
 */
export function sensitivityModel(percent: number, width: number, height: number): OpticalModel {
  const fraction = REFERENCE_RADIUS_FRACTION;
  const k1 = (percent / 100) / (fraction * fraction);
  const scale = Math.min(width, height) / 2;
  return assembleModel({
    family: "experimental",
    brown: { ...brownZero(width / 2, height / 2, scale), k1 },
    fx: scale,
    fy: scale,
    affine: IDENTITY_AFFINE,
    width,
    height,
  });
}

export type DomainKind = "corner" | "boundary" | "interior";

export type DomainSurvey = {
  samples: number;
  cornerSamples: number;
  boundarySamples: number;
  interiorSamples: number;
  lost: number;
  foldedSamples: number;
  maxRoundtripPx: number;
  maxRoundtripOnUnfoldedPx: number;
  unfoldedSamples: number;
  minDet: number;
  coversCorners: boolean;
  coversBoundary: boolean;
  tolerancePx: number;
  jacobianStepPx: number;
  invertibleOnSamples: boolean;
  note: string;
};

/** Corners, the boundary, and an interior lattice. The note states what this does not prove. */
export function surveyDomain(m: OpticalModel, width: number, height: number, n = 8): DomainSurvey {
  const pts: { p: XY; kind: DomainKind }[] = [];
  const x1 = Math.max(0, width - 1);
  const y1 = Math.max(0, height - 1);
  const corners = [
    { x: 0, y: 0 },
    { x: x1, y: 0 },
    { x: 0, y: y1 },
    { x: x1, y: y1 },
  ];
  for (const p of corners) pts.push({ p, kind: "corner" });
  const edgeN = Math.max(2, n);
  for (let i = 1; i < edgeN; i++) {
    const t = i / edgeN;
    pts.push({ p: { x: t * x1, y: 0 }, kind: "boundary" });
    pts.push({ p: { x: t * x1, y: y1 }, kind: "boundary" });
    pts.push({ p: { x: 0, y: t * y1 }, kind: "boundary" });
    pts.push({ p: { x: x1, y: t * y1 }, kind: "boundary" });
  }
  const inner = Math.max(2, n);
  for (let j = 1; j < inner; j++) {
    for (let i = 1; i < inner; i++) {
      pts.push({ p: { x: (i / inner) * x1, y: (j / inner) * y1 }, kind: "interior" });
    }
  }
  let lost = 0;
  let folded = 0;
  let maxTrip = 0;
  let unfoldedTrip = 0;
  let unfolded = 0;
  let minDet = Infinity;
  for (const item of pts) {
    const det = opticalJacobian(item.p, m).det;
    const foldedHere = !Number.isFinite(det) || det <= 1e-4;
    if (foldedHere) folded++;
    else minDet = Math.min(minDet, det);
    const q = opticalForward(item.p, m);
    const back = opticalInverse(q, m);
    if (!back) {
      lost++;
      continue;
    }
    const trip = Math.hypot(back.x - item.p.x, back.y - item.p.y);
    maxTrip = Math.max(maxTrip, trip);
    if (!foldedHere) {
      unfolded++;
      unfoldedTrip = Math.max(unfoldedTrip, trip);
    }
  }
  const cornerSamples = pts.filter((item) => item.kind === "corner").length;
  const boundarySamples = pts.filter((item) => item.kind === "boundary").length;
  const interiorSamples = pts.filter((item) => item.kind === "interior").length;
  const invertibleOnSamples = lost === 0 && folded === 0 && maxTrip <= ROUNDTRIP_TOLERANCE_PX && minDet > 1e-4;
  return {
    samples: pts.length,
    cornerSamples,
    boundarySamples,
    interiorSamples,
    lost,
    foldedSamples: folded,
    maxRoundtripPx: maxTrip,
    maxRoundtripOnUnfoldedPx: unfoldedTrip,
    unfoldedSamples: unfolded,
    minDet: Number.isFinite(minDet) ? minDet : 0,
    coversCorners: cornerSamples === 4,
    coversBoundary: boundarySamples > 0,
    tolerancePx: ROUNDTRIP_TOLERANCE_PX,
    jacobianStepPx: 1e-3,
    invertibleOnSamples,
    note: JACOBIAN_SAMPLE_NOTE,
  };
}

/** Stored landmarks move into the inverse-sampled frame. Identity when the correction is not live. */
export function analyticalLandmarks<T extends XY>(points: T[], m: OpticalModel, corrected: boolean): T[] {
  if (!corrected) return points;
  return points.map((p) => {
    const q = opticalInverse(p, m);
    return q ? { ...p, x: q.x, y: q.y } : p;
  });
}


export type MappingReport = {
  invertible: boolean;
  maxRoundtripPx: number;
  maxDisplacementPx: number;
  rmsDisplacementPx: number;
  minDet: number;
  maxDet: number;
  folded: boolean;
  radial: { at: string; radial: number; tangential: number }[];
  checkerRms: number;
  invalidFraction: number;
};

export function mappingReport(m: OpticalModel, width: number, height: number, n = 9): MappingReport {
  const samples: XY[] = [];
  for (let j = 1; j < n; j++) {
    for (let i = 1; i < n; i++) samples.push({ x: (i * width) / n, y: (j * height) / n });
  }
  let maxTrip = 0;
  let maxDisp = 0;
  let sumSq = 0;
  let minDet = Infinity;
  let maxDet = -Infinity;
  let folded = false;
  let lost = 0;
  let outside = 0;
  for (const p of samples) {
    const q = opticalForward(p, m);
    const back = opticalInverse(q, m);
    if (!back) lost++;
    else maxTrip = Math.max(maxTrip, Math.hypot(back.x - p.x, back.y - p.y));
    const disp = Math.hypot(q.x - p.x, q.y - p.y);
    maxDisp = Math.max(maxDisp, disp);
    sumSq += disp * disp;
    const det = opticalJacobian(p, m).det;
    if (Number.isFinite(det)) {
      minDet = Math.min(minDet, det);
      maxDet = Math.max(maxDet, det);
      if (det <= 0) folded = true;
    } else folded = true;
    if (q.x < 0 || q.y < 0 || q.x >= width || q.y >= height) outside++;
  }
  const radii = [0.25, 0.55, 0.85];
  const radial = radii.map((frac) => {
    const p = { x: m.brown.cx + frac * m.brown.scale, y: m.brown.cy };
    const scale = radialTangential(p, m);
    return { at: `${frac.toFixed(2)} of the normalization radius`, radial: scale?.radial ?? Number.NaN, tangential: scale?.tangential ?? Number.NaN };
  });
  const cells = 4;
  const x0 = width * 0.3;
  const y0 = height * 0.3;
  const side = Math.min(width, height) * 0.1;
  let edgeSq = 0;
  let edges = 0;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const corners = [
        { x: x0 + i * side, y: y0 + j * side },
        { x: x0 + (i + 1) * side, y: y0 + j * side },
        { x: x0 + (i + 1) * side, y: y0 + (j + 1) * side },
        { x: x0 + i * side, y: y0 + (j + 1) * side },
      ];
      const moved = corners.map((c) => opticalForward(c, m));
      for (let e = 0; e < 4; e++) {
        const a = corners[e]!;
        const b = corners[(e + 1) % 4]!;
        const ideal = Math.hypot(b.x - a.x, b.y - a.y);
        const c = moved[e]!;
        const d = moved[(e + 1) % 4]!;
        const observed = Math.hypot(d.x - c.x, d.y - c.y);
        const rel = observed / ideal - 1;
        edgeSq += rel * rel;
        edges++;
      }
    }
  }
  const invertible = lost === 0 && !folded && maxTrip < 0.2 && minDet > 1e-4;
  return {
    invertible,
    maxRoundtripPx: maxTrip,
    maxDisplacementPx: maxDisp,
    rmsDisplacementPx: Math.sqrt(sumSq / samples.length),
    minDet: Number.isFinite(minDet) ? minDet : 0,
    maxDet: Number.isFinite(maxDet) ? maxDet : 0,
    folded,
    radial,
    checkerRms: Math.sqrt(edgeSq / edges),
    invalidFraction: outside / samples.length,
  };
}

export type Raster = { width: number; height: number; data: Uint8ClampedArray };

export type WarpResult = { width: number; height: number; data: Uint8ClampedArray; invalid: number; rejected: boolean };

function sample(src: Raster, x: number, y: number): [number, number, number, number] | null {
  if (x < 0.5 || y < 0.5 || x > src.width - 0.5 || y > src.height - 0.5) return null;
  const X = x - 0.5;
  const Y = y - 0.5;
  const x0 = Math.floor(X);
  const y0 = Math.floor(Y);
  const x1 = Math.min(src.width - 1, x0 + 1);
  const y1 = Math.min(src.height - 1, y0 + 1);
  const tx = X - x0;
  const ty = Y - y0;
  const at = (ix: number, iy: number) => {
    const o = (iy * src.width + ix) * 4;
    return [src.data[o]!, src.data[o + 1]!, src.data[o + 2]!, src.data[o + 3]!] as [number, number, number, number];
  };
  const a = at(x0, y0);
  const b = at(x1, y0);
  const c = at(x0, y1);
  const d = at(x1, y1);
  const mix = (i: number) => (a[i] * (1 - tx) + b[i] * tx) * (1 - ty) + (c[i] * (1 - tx) + d[i] * tx) * ty;
  return [mix(0), mix(1), mix(2), mix(3)];
}

/** Inverse-sample a corrected raster. Does not write into src. Same width and height. */
export function warpRaster(src: Raster, m: OpticalModel): WarpResult {
  const out = new Uint8ClampedArray(src.data.length);
  if (isIdentityModel(m)) {
    out.set(src.data);
    return { width: src.width, height: src.height, data: out, invalid: 0, rejected: false };
  }
  if (!mappingReport(m, src.width, src.height, 5).invertible) {
    return { width: src.width, height: src.height, data: out, invalid: 1, rejected: true };
  }
  let invalid = 0;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const srcPt = opticalForward({ x: x + 0.5, y: y + 0.5 }, m);
      const color = sample(src, srcPt.x, srcPt.y);
      const o = (y * src.width + x) * 4;
      if (!color) {
        invalid++;
        continue;
      }
      out[o] = color[0];
      out[o + 1] = color[1];
      out[o + 2] = color[2];
      out[o + 3] = color[3];
    }
  }
  return { width: src.width, height: src.height, data: out, invalid: invalid / (src.width * src.height), rejected: false };
}

/** The same normalized coefficients, in a raster that was scaled by s. */
export function scaleModel(m: OpticalModel, s: number): OpticalModel {
  return {
    ...m,
    brown: { ...m.brown, cx: m.brown.cx * s, cy: m.brown.cy * s, scale: m.brown.scale * s },
    fx: m.fx * s,
    fy: m.fy * s,
    affine: { ...m.affine, tx: m.affine.tx * s, ty: m.affine.ty * s },
  };
}

export function gridLines(m: OpticalModel, width: number, height: number, cells = 10): { ideal: XY[]; observed: XY[] }[] {
  const lines: { ideal: XY[]; observed: XY[] }[] = [];
  const margin = 0.08;
  const samples = 24;
  for (let i = 0; i <= cells; i++) {
    const t = margin + ((1 - 2 * margin) * i) / cells;
    const horizontal: XY[] = [];
    const vertical: XY[] = [];
    for (let s = 0; s <= samples; s++) {
      const u = margin + ((1 - 2 * margin) * s) / samples;
      horizontal.push({ x: u * width, y: t * height });
      vertical.push({ x: t * width, y: u * height });
    }
    lines.push({ ideal: horizontal, observed: horizontal.map((p) => opticalForward(p, m)) });
    lines.push({ ideal: vertical, observed: vertical.map((p) => opticalForward(p, m)) });
  }
  return lines;
}

export type CenterSet = {
  scan: XY;
  principal: XY;
  earth: { x: number; y: number; r: number; rmsPx: number } | null;
  film: null;
  filmNote: string;
  earthNote: string;
};

export function centersFor(kind: string, width: number, height: number, principal: XY): CenterSet {
  const known = (kind === "nasa-svs-30613" || kind === "nasa-archival") && MEASURED_LIMB[kind].width === width && MEASURED_LIMB[kind].height === height
    ? MEASURED_LIMB[kind as KnownPlate]
    : null;
  return {
    scan: scanCenter(width, height),
    principal,
    earth: known ? { x: known.cx, y: known.cy, r: known.r, rmsPx: known.rmsPx } : null,
    film: null,
    filmNote: "The film-frame center is not in this file. Neither hosted derivative keeps the rebate.",
    earthNote: known
      ? "Measured limb of this file. It is not the principal point, and it is not used unless you ask for the display."
      : "No limb measurement for this file. The view will not invent an Earth center.",
  };
}

/** Pan only. Zoom is unchanged. Landmark storage is not an input. */
export function panToPlace(domain: Domain, cssW: number, cssH: number, camera: Camera, world: XY, screen: XY): Camera {
  const current = frameOf(domain, cssW, cssH, camera);
  const nx = (world.x - domain.minX) / current.dw;
  const ny = domain.yDown ? (world.y - domain.minY) / current.dh : (domain.maxY - world.y) / current.dh;
  const ox = screen.x - nx * current.dw * current.s;
  const oy = screen.y - ny * current.dh * current.s;
  return {
    zoom: camera.zoom,
    panX: ox - (cssW - current.dw * current.s) / 2,
    panY: oy - (cssH - current.dh * current.s) / 2,
  };
}

export type RegistrationSnapshot = {
  looKm: number | null;
  meanAbsH: number | null;
  tissotAnisotropy: number | null;
  tissotArea: number | null;
  landmarkRmsPx: number | null;
};

export function registrationDelta(original: RegistrationSnapshot, corrected: RegistrationSnapshot) {
  const sub = (a: number | null, b: number | null) => (a == null || b == null ? null : b - a);
  return {
    looKm: sub(original.looKm, corrected.looKm),
    meanAbsH: sub(original.meanAbsH, corrected.meanAbsH),
    tissotAnisotropy: sub(original.tissotAnisotropy, corrected.tissotAnisotropy),
    tissotArea: sub(original.tissotArea, corrected.tissotArea),
    landmarkRmsPx: sub(original.landmarkRmsPx, corrected.landmarkRmsPx),
    historicalLooKm: HISTORICAL_LOO_KM,
    note: "The change is the registration moving under a warp. It is not a change in the Earth's curvature. The historical 418.8 km baseline is not a lens result, and these coefficients were not chosen to move either number.",
  };
}

export type ConvexityRow = { cap: CapKind; H: number; radiusRatio: number };

/** The same warp on three known surfaces. H is the surface, not the picture. */
export function convexityCue(m: OpticalModel): { rows: ConvexityRow[]; sameDirection: boolean; statement: string } {
  const local: OpticalModel = {
    ...m,
    brown: { ...m.brown, cx: 0, cy: 0, scale: 1 },
    fx: 1,
    fy: 1,
  };
  const rows = (["convex", "concave", "plane"] as const).map((cap) => {
    const spec = {
      cap,
      projection: "perspective" as const,
      distance: 6,
      focal: 4,
      magnification: 0.67,
      angleDeg: 0,
      radius: 2,
      aperture: 1,
      texture: "checker" as const,
      density: 8,
      shade: "texture" as const,
      wireframe: false,
      normals: false,
      indicatrices: false,
      axes: false,
      indicatrixScale: "absolute" as const,
      indicatrixRadius: 0.18,
      compare: false,
      compareWith: "plane" as const,
      displayGain: 1,
    };
    const truth = groundTruth(spec, 0, 0);
    const samples: XY[] = [];
    for (let i = 0; i < 36; i++) {
      const t = (2 * Math.PI * i) / 36;
      const hit = project(spec, Math.cos(t) * 0.7, Math.sin(t) * 0.7);
      if (hit?.valid) samples.push({ x: hit.u, y: hit.v });
    }
    const mean = (pts: XY[]) => pts.reduce((s, p) => s + Math.hypot(p.x, p.y), 0) / Math.max(1, pts.length);
    const warped = samples.map((p) => opticalForward(p, local));
    return { cap, H: truth?.H ?? Number.NaN, radiusRatio: mean(warped) / mean(samples) };
  });
  const signs = rows.map((row) => Math.sign(row.radiusRatio - 1));
  const sameDirection = signs.every((s) => s === signs[0] && s !== 0) || signs.every((s) => s === 0);
  const statement = sameDirection
    ? "The same warp moves the outline of a convex cap, a concave cap, and a plane in the same direction. It does not add convexity to one of them. H of each surface is unchanged. Hollow Genius asks the convexity prior of a face. Sagan's observer session asks it of a cap. Neither prior is a lens coefficient."
    : "This warp does not move the three outlines the same way. That is still a change in the picture. H of each surface is unchanged, and the coefficient was not chosen to prefer a convex reading. Hollow Genius and Sagan's session ask about the observer, not about k1.";
  return { rows, sameDirection, statement };
}

export function authorityLine(m: OpticalModel): string {
  if (m.authority === "rectilinear-assumption") return "Rectilinear reference. An assumption of no distortion, not a recovered calibration.";
  if (m.authority === "experimental-demonstration") return "Experimental demonstration. These coefficients are not a Zeiss calibration of AS17-148-22727.";
  return "Visitor coefficients. Experimental. Not a historical calibration.";
}

export type ChainInput = {
  kind: string;
  sha256: string | null;
  width: number;
  height: number;
  model: OpticalModel;
  analyticalFrame: "observed" | "corrected";
  correctionApplied: boolean;
  earthDisplay: boolean;
  zoom: number;
  panX: number;
  panY: number;
};

/** Native points stay native. This is the chain, not a second copy of the raster. */
export function transformationChain(input: ChainInput) {
  const centers = centersFor(input.kind, input.width, input.height, { x: input.model.brown.cx, y: input.model.brown.cy });
  return {
    source: { kind: input.kind, sha256: input.sha256, width: input.width, height: input.height, bytesModified: false },
    publicationCrop: {
      known: false,
      applied: false,
      note: "The pixel mapping from the film gate to this file is unknown. No crop or rotation was inserted.",
    },
    centers: {
      scan: centers.scan,
      film: null,
      principal: { ...centers.principal, role: input.model.principalRole },
      earth: centers.earth ? { ...centers.earth, role: "measured-limb", analytical: false } : null,
    },
    optical: {
      family: input.model.family,
      authority: input.model.authority,
      appliedToPhotograph: input.correctionApplied,
      analyticalFrame: input.analyticalFrame,
      brown: input.model.brown,
      fx: input.model.fx,
      fy: input.model.fy,
      affine: input.model.affine,
      historicallyCalibrated: false,
    },
    display: {
      zoom: input.zoom,
      panX: input.panX,
      panY: input.panY,
      earthCentered: input.earthDisplay,
      analytical: false,
    },
    landmarks: "Stored in native raster pixels. A corrected frame is a view through the inverse. It is not baked.",
    historicalLooKm: HISTORICAL_LOO_KM,
  };
}
