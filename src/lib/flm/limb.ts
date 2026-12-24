/**
 * Image-plane limb geometry ported from process_iss_limb.py.
 * A fitted normal is the normal of a curve in the photograph.
 * It is not a physical surface normal and not a ray direction.
 */
import { solveLinear } from "../a17/kernel";
import { HISTORICAL_CIRCLE, HISTORICAL_RASTER } from "./provenance";

export type XY = { x: number; y: number };

export type LimbKind = "atmospheric-edge" | "cloud-boundary" | "visitor" | "archived-curve";

export type LimbSample = XY & { kind: LimbKind };

export type CircleModel = { mode: "circle"; cx: number; cy: number; r: number };
export type ParabolaModel = { mode: "parabola"; a: number; b: number; c: number };
export type ConicModel = { mode: "conic"; A: number; B: number; C: number; D: number; E: number; F: number };
export type LimbModel = CircleModel | ParabolaModel | ConicModel;

export type LimbFit = {
  model: LimbModel;
  residMeanPx: number;
  residRmsPx: number;
  huber: number;
  count: number;
};

export type NormalLine = {
  xA: number;
  yA: number;
  xB: number;
  yB: number;
  x0: number;
  y0: number;
  nx: number;
  ny: number;
  angleDeg: number;
};

export type CurvatureSample = {
  sNorm: number;
  x: number;
  y: number;
  kappa: number;
  radiusPx: number;
  thetaDeg: number;
  evoluteX: number;
  evoluteY: number;
};

export const HISTORICAL_U_OFFSETS = [-40, -20, 0, 20, 40, 80, 120, 180, 240] as const;

export const LIMB_NORMAL_NOTE =
  "These arrows are normals of a curve drawn in the image. They point toward the algebraic center of that curve. They are not physical surface normals, not nadir, and not a concavity measurement.";

export const HISTORICAL_MODEL: CircleModel = {
  mode: "circle",
  cx: HISTORICAL_CIRCLE.cx,
  cy: HISTORICAL_CIRCLE.cy,
  r: HISTORICAL_CIRCLE.r,
};

function leastSquares(A: number[][], b: number[]): number[] {
  const m = A.length;
  const n = A[0]?.length ?? 0;
  const ata = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const atb = new Array<number>(n).fill(0);
  for (let i = 0; i < m; i++) {
    const row = A[i]!;
    for (let r = 0; r < n; r++) {
      atb[r] += row[r]! * b[i]!;
      for (let c = 0; c < n; c++) ata[r]![c] += row[r]! * row[c]!;
    }
  }
  return solveLinear(ata, atb);
}

export function linspace(a: number, b: number, n: number): number[] {
  if (n <= 1) return [a];
  const step = (b - a) / (n - 1);
  return Array.from({ length: n }, (_, i) => a + step * i);
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1);
}

function huber(resid: number[], delta = 2): number {
  let sum = 0;
  for (const value of resid) {
    const abs = Math.abs(value);
    sum += abs <= delta ? 0.5 * value * value : delta * (abs - 0.5 * delta);
  }
  return sum / Math.max(resid.length, 1);
}

export function fitCircle(points: XY[]): { model: CircleModel; resid: number[] } {
  const A = points.map((p) => [p.x, p.y, 1]);
  const b = points.map((p) => -(p.x * p.x + p.y * p.y));
  const [a1, b1, c1] = leastSquares(A, b);
  const cx = -a1! / 2;
  const cy = -b1! / 2;
  const r = Math.sqrt(Math.max((a1! * a1! + b1! * b1!) / 4 - c1!, 1e-9));
  const resid = points.map((p) => Math.abs(Math.hypot(p.x - cx, p.y - cy) - r));
  return { model: { mode: "circle", cx, cy, r }, resid };
}

export function fitParabola(points: XY[]): { model: ParabolaModel; resid: number[] } {
  const A = points.map((p) => [p.x * p.x, p.x, 1]);
  const b = points.map((p) => p.y);
  const [a, b1, c] = leastSquares(A, b);
  const resid = points.map((p) => Math.abs(p.y - (a! * p.x * p.x + b1! * p.x + c!)));
  return { model: { mode: "parabola", a: a!, b: b1!, c: c! }, resid };
}

function invert3(m: number[][]): number[][] | null {
  const det =
    m[0]![0]! * (m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!) -
    m[0]![1]! * (m[1]![0]! * m[2]![2]! - m[1]![2]! * m[2]![0]!) +
    m[0]![2]! * (m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!);
  if (Math.abs(det) < 1e-18) return null;
  const inv = (a: number) => a / det;
  return [
    [
      inv(m[1]![1]! * m[2]![2]! - m[1]![2]! * m[2]![1]!),
      inv(m[0]![2]! * m[2]![1]! - m[0]![1]! * m[2]![2]!),
      inv(m[0]![1]! * m[1]![2]! - m[0]![2]! * m[1]![1]!),
    ],
    [
      inv(m[1]![2]! * m[2]![0]! - m[1]![0]! * m[2]![2]!),
      inv(m[0]![0]! * m[2]![2]! - m[0]![2]! * m[2]![0]!),
      inv(m[0]![2]! * m[1]![0]! - m[0]![0]! * m[1]![2]!),
    ],
    [
      inv(m[1]![0]! * m[2]![1]! - m[1]![1]! * m[2]![0]!),
      inv(m[0]![1]! * m[2]![0]! - m[0]![0]! * m[2]![1]!),
      inv(m[0]![0]! * m[1]![1]! - m[0]![1]! * m[1]![0]!),
    ],
  ];
}

function mul3(a: number[][], b: number[][]): number[][] {
  const out = [0, 1, 2].map(() => [0, 0, 0]);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i]![j] = a[i]![0]! * b[0]![j]! + a[i]![1]! * b[1]![j]! + a[i]![2]! * b[2]![j]!;
    }
  }
  return out;
}

function transpose(m: number[][]): number[][] {
  return [0, 1, 2].map((j) => [m[0]![j]!, m[1]![j]!, m[2]![j]!]);
}

function matVec(m: number[][], v: number[]): number[] {
  return m.map((row) => row[0]! * v[0]! + row[1]! * v[1]! + row[2]! * v[2]!);
}

/** Real eigenpairs of a 3×3 matrix. Complex pairs are skipped. */
function eigenReal3(m: number[][]): { value: number; vector: number[] }[] {
  const a = m[0]![0]!;
  const b = m[0]![1]!;
  const c = m[0]![2]!;
  const d = m[1]![0]!;
  const e = m[1]![1]!;
  const f = m[1]![2]!;
  const g = m[2]![0]!;
  const h = m[2]![1]!;
  const i = m[2]![2]!;
  const tr = a + e + i;
  const det =
    a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const s =
    a * e + a * i + e * i - b * d - c * g - f * h;
  // λ³ - tr λ² + s λ - det = 0
  const p = [
    -det,
    s,
    -tr,
    1,
  ];
  const roots = cubicRoots(p[3]!, p[2]!, p[1]!, p[0]!);
  const pairs: { value: number; vector: number[] }[] = [];
  for (const value of roots) {
    const shift = [
      [a - value, b, c],
      [d, e - value, f],
      [g, h, i - value],
    ];
    const r0 = shift[0]!;
    const r1 = shift[1]!;
    const cross = [
      r0[1]! * r1[2]! - r0[2]! * r1[1]!,
      r0[2]! * r1[0]! - r0[0]! * r1[2]!,
      r0[0]! * r1[1]! - r0[1]! * r1[0]!,
    ];
    let vector = cross;
    if (Math.hypot(...vector) < 1e-8) {
      const r2 = shift[2]!;
      vector = [
        r0[1]! * r2[2]! - r0[2]! * r2[1]!,
        r0[2]! * r2[0]! - r0[0]! * r2[2]!,
        r0[0]! * r2[1]! - r0[1]! * r2[0]!,
      ];
    }
    const norm = Math.hypot(...vector);
    if (norm < 1e-10) continue;
    pairs.push({ value, vector: vector.map((v) => v / norm) });
  }
  return pairs;
}

function cubicRoots(a: number, b: number, c: number, d: number): number[] {
  if (Math.abs(a) < 1e-18) return [];
  const A = b / a;
  const B = c / a;
  const C = d / a;
  const p = B - (A * A) / 3;
  const q = C + (2 * A * A * A) / 27 - (A * B) / 3;
  const disc = (q * q) / 4 + (p * p * p) / 27;
  const shift = -A / 3;
  if (disc > 1e-12) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    return [u + v + shift];
  }
  const r = Math.sqrt(Math.max(0, -p / 3));
  const ang = Math.acos(Math.max(-1, Math.min(1, (-q / 2) / (r * r * r || 1))));
  return [2 * r * Math.cos(ang / 3) + shift, 2 * r * Math.cos((ang + 2 * Math.PI) / 3) + shift, 2 * r * Math.cos((ang + 4 * Math.PI) / 3) + shift];
}

/** Fitzgibbon's direct ellipse fit, with the script's light ridge. Returns null when the constraint fails. */
export function fitConic(points: XY[], lam = 1e-6): { model: ConicModel; resid: number[] } | null {
  if (points.length < 6) return null;
  const D1 = points.map((p) => [p.x * p.x, p.x * p.y, p.y * p.y]);
  const D2 = points.map((p) => [p.x, p.y, 1]);
  const gram = (left: number[][], right: number[][]) => {
    const out = [0, 1, 2].map(() => [0, 0, 0]);
    for (let i = 0; i < left.length; i++) {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[r]![c] += left[i]![r]! * right[i]![c]!;
    }
    return out;
  };
  const S1 = gram(D1, D1);
  const S2 = gram(D1, D2);
  const S3 = gram(D2, D2);
  for (let i = 0; i < 3; i++) {
    S1[i]![i] += lam;
    S3[i]![i] += lam;
  }
  const C1 = [
    [0, 0, 2],
    [0, -1, 0],
    [2, 0, 0],
  ];
  const iS1 = invert3(S1);
  const iS3 = invert3(S3);
  if (!iS1 || !iS3) return null;
  const M = mul3(mul3(mul3(mul3(mul3(iS3, transpose(S2)), iS1), C1), iS1), mul3(S2, iS3));
  const pairs = eigenReal3(M).filter((pair) => pair.value > 1e-8);
  if (!pairs.length) return null;
  const a2 = pairs[0]!.vector;
  const quad = matVec(iS1, matVec(S2, a2)).map((v) => -v);
  const model: ConicModel = {
    mode: "conic",
    A: quad[0]!,
    B: quad[1]!,
    C: quad[2]!,
    D: a2[0]!,
    E: a2[1]!,
    F: a2[2]!,
  };
  const resid = points.map((p) =>
    Math.abs(model.A * p.x * p.x + model.B * p.x * p.y + model.C * p.y * p.y + model.D * p.x + model.E * p.y + model.F),
  );
  return { model, resid };
}

export function fitLimb(points: XY[], tryConic = true): LimbFit | null {
  if (points.length < 6) return null;
  const circle = fitCircle(points);
  let best: LimbFit = summarize("circle", circle.model, circle.resid);
  let bestScore = huber(circle.resid);
  const para = fitParabola(points);
  const paraScore = huber(para.resid);
  if (paraScore < bestScore * 0.98) {
    best = summarize("parabola", para.model, para.resid);
    bestScore = paraScore;
  }
  if (tryConic) {
    const conic = fitConic(points);
    if (conic) {
      const score = huber(conic.resid.map((value) => value * 3000));
      if (score < Math.min(bestScore, paraScore) * 0.9) best = summarize("conic", conic.model, conic.resid);
    }
  }
  return best;
}

function summarize(mode: LimbModel["mode"], model: LimbModel, resid: number[]): LimbFit {
  return {
    model,
    residMeanPx: mean(resid),
    residRmsPx: Math.sqrt(mean(resid.map((value) => value * value))),
    huber: huber(mode === "conic" ? resid.map((value) => value * 3000) : resid),
    count: resid.length,
  };
}

export function extendLine(p: XY, v: XY, width: number, height: number): [XY, XY] | null {
  const ts: number[] = [];
  if (Math.abs(v.x) > 1e-9) {
    ts.push((0 - p.x) / v.x, (width - p.x) / v.x);
  }
  if (Math.abs(v.y) > 1e-9) {
    ts.push((0 - p.y) / v.y, (height - p.y) / v.y);
  }
  const hits: XY[] = [];
  for (const t of ts) {
    const x = p.x + v.x * t;
    const y = p.y + v.y * t;
    if (x >= -1e-6 && x <= width + 1e-6 && y >= -1e-6 && y <= height + 1e-6) hits.push({ x, y });
  }
  let best: [XY, XY] | null = null;
  let bestd = -1;
  for (let i = 0; i < hits.length; i++) {
    for (let j = i + 1; j < hits.length; j++) {
      const d = (hits[i]!.x - hits[j]!.x) ** 2 + (hits[i]!.y - hits[j]!.y) ** 2;
      if (d > bestd) {
        bestd = d;
        best = [hits[i]!, hits[j]!];
      }
    }
  }
  return best;
}

function angleDeg(nx: number, ny: number): number {
  return (Math.atan2(ny, nx) * 180) / Math.PI;
}

function wrappedAngle(nx: number, ny: number): number {
  return (angleDeg(nx, ny) + 360) % 180;
}

export function sampleNormals(
  model: CircleModel | ParabolaModel,
  width: number,
  height: number,
  num = 24,
  yCap = 0.55 * height,
): { curve: XY[]; lines: NormalLine[] } {
  const curve: XY[] = [];
  const lines: NormalLine[] = [];
  if (model.mode === "parabola") {
    for (const x of linspace(50, width - 50, num)) {
      const y = model.a * x * x + model.b * x + model.c;
      if (y > yCap) continue;
      const dy = 2 * model.a * x + model.b;
      let nx = -dy;
      let ny = 1;
      const len = Math.hypot(nx, ny) + 1e-9;
      nx /= len;
      ny /= len;
      const seg = extendLine({ x, y }, { x: nx, y: ny }, width, height);
      if (!seg) continue;
      curve.push({ x, y });
      lines.push({ xA: seg[0].x, yA: seg[0].y, xB: seg[1].x, yB: seg[1].y, x0: x, y0: y, nx, ny, angleDeg: wrappedAngle(nx, ny) });
    }
  } else {
    const xMin = Math.max(0, model.cx - model.r);
    const xMax = Math.min(width - 1, model.cx + model.r);
    for (const x of linspace(xMin + 1, xMax - 1, num)) {
      const disc = model.r * model.r - (x - model.cx) * (x - model.cx);
      if (disc <= 0) continue;
      const y = model.cy - Math.sqrt(disc);
      if (y > yCap) continue;
      let nx = model.cx - x;
      let ny = model.cy - y;
      const len = Math.hypot(nx, ny) + 1e-9;
      nx /= len;
      ny /= len;
      const seg = extendLine({ x, y }, { x: nx, y: ny }, width, height);
      if (!seg) continue;
      curve.push({ x, y });
      lines.push({ xA: seg[0].x, yA: seg[0].y, xB: seg[1].x, yB: seg[1].y, x0: x, y0: y, nx, ny, angleDeg: wrappedAngle(nx, ny) });
    }
  }
  return { curve, lines };
}

function gradient(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  if (n === 1) return [0];
  const out = new Array<number>(n);
  out[0] = values[1]! - values[0]!;
  out[n - 1] = values[n - 1]! - values[n - 2]!;
  for (let i = 1; i < n - 1; i++) out[i] = (values[i + 1]! - values[i - 1]!) / 2;
  return out;
}

export function curvatureOf(
  model: CircleModel | ParabolaModel,
  width: number,
  height: number,
  n = 300,
  yCapFrac = 0.6,
): CurvatureSample[] {
  const xs: number[] = [];
  const ys: number[] = [];
  if (model.mode === "parabola") {
    for (const x of linspace(0, width - 1, n)) {
      const y = model.a * x * x + model.b * x + model.c;
      if (y >= 0 && y <= yCapFrac * height) {
        xs.push(x);
        ys.push(y);
      }
    }
  } else {
    const xMin = Math.max(0, model.cx - model.r);
    const xMax = Math.min(width - 1, model.cx + model.r);
    for (const x of linspace(xMin, xMax, n)) {
      const disc = Math.max(0, model.r * model.r - (x - model.cx) * (x - model.cx));
      const y = model.cy - Math.sqrt(disc);
      if (y >= 0 && y <= yCapFrac * height) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  if (xs.length < 2) return [];
  const s = [0];
  for (let i = 1; i < xs.length; i++) s.push(s[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!));
  const total = s[s.length - 1] || 1;
  const dx = gradient(xs);
  const dy = gradient(ys);
  return xs.map((x, i) => {
    let kappa = 0;
    let theta = 0;
    let ex = x;
    let ey = ys[i]!;
    if (model.mode === "circle") {
      kappa = 1 / (model.r || 1e-9);
      theta = (Math.atan2(dy[i]!, dx[i]!) * 180) / Math.PI;
      ex = model.cx;
      ey = model.cy;
    } else {
      const yp = 2 * model.a * x + model.b;
      const ypp = 2 * model.a + 1e-12;
      kappa = Math.abs(ypp / Math.pow(1 + yp * yp, 1.5));
      theta = (Math.atan(yp) * 180) / Math.PI;
      const coeff = (1 + yp * yp) / ypp;
      ex = x - yp * coeff;
      ey = ys[i]! + coeff;
    }
    return {
      sNorm: s[i]! / total,
      x,
      y: ys[i]!,
      kappa,
      radiusPx: 1 / (kappa > 1e-12 ? kappa : 1e12),
      thetaDeg: theta,
      evoluteX: ex,
      evoluteY: ey,
    };
  });
}

export type UvRecord = {
  family: "iso-v" | "iso-u";
  v: number;
  uPx: number;
  x: number;
  y: number;
  nx: number | null;
  ny: number | null;
  angleDeg: number | null;
};

export function uvGrid(
  model: CircleModel | ParabolaModel,
  width: number,
  height: number,
  offsets: readonly number[] = HISTORICAL_U_OFFSETS,
  nV = 60,
  yCapFrac = 0.55,
): UvRecord[] {
  const rawX: number[] = [];
  const rawY: number[] = [];
  const rawNx: number[] = [];
  const rawNy: number[] = [];
  if (model.mode === "parabola") {
    for (const x of linspace(0, width - 1, nV)) {
      const y = model.a * x * x + model.b * x + model.c;
      const dy = 2 * model.a * x + model.b;
      let nx = -dy;
      let ny = 1;
      const len = Math.hypot(nx, ny) + 1e-9;
      nx /= len;
      ny /= len;
      rawX.push(x);
      rawY.push(y);
      rawNx.push(nx);
      rawNy.push(ny);
    }
  } else {
    const xMin = Math.max(0, model.cx - model.r);
    const xMax = Math.min(width - 1, model.cx + model.r);
    for (const x of linspace(xMin, xMax, nV)) {
      const disc = Math.max(0, model.r * model.r - (x - model.cx) * (x - model.cx));
      const y = model.cy - Math.sqrt(disc);
      let nx = model.cx - x;
      let ny = model.cy - y;
      const len = Math.hypot(nx, ny) + 1e-9;
      nx /= len;
      ny /= len;
      rawX.push(x);
      rawY.push(y);
      rawNx.push(nx);
      rawNy.push(ny);
    }
  }
  const keep = rawY.map((y) => y >= 0 && y <= yCapFrac * height);
  const xs = rawX.filter((_, i) => keep[i]);
  const ys = rawY.filter((_, i) => keep[i]);
  const nx = rawNx.filter((_, i) => keep[i]);
  const ny = rawNy.filter((_, i) => keep[i]);
  const s = [0];
  for (let i = 1; i < xs.length; i++) s.push(s[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!));
  const total = s[s.length - 1] || 1;
  const v = s.map((value) => value / total);
  const records: UvRecord[] = [];
  for (let i = 0; i < xs.length; i++) {
    records.push({
      family: "iso-v",
      v: v[i]!,
      uPx: 0,
      x: xs[i]!,
      y: ys[i]!,
      nx: nx[i]!,
      ny: ny[i]!,
      angleDeg: wrappedAngle(nx[i]!, ny[i]!),
    });
  }
  for (const u of offsets) {
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i]! + nx[i]! * u;
      const y = ys[i]! + ny[i]! * u;
      if (x < 0 || x > width - 1 || y < 0 || y > height - 1) continue;
      records.push({ family: "iso-u", v: v[i]!, uPx: u, x, y, nx: null, ny: null, angleDeg: null });
    }
  }
  return records;
}

/**
 * Two image-plane edges in the top band.
 * The first dark-to-bright crossing is treated as the atmospheric limb candidate.
 * A later strong rise, when present, is treated as a cloud boundary candidate.
 * Neither label is a physical identification.
 */
export function detectEdges(
  rgb: Uint8ClampedArray | Float32Array,
  width: number,
  height: number,
  topFrac = 0.45,
): { atmospheric: LimbSample[]; cloud: LimbSample[] } {
  const atmospheric: LimbSample[] = [];
  const cloud: LimbSample[] = [];
  const band = Math.max(8, Math.floor(height * topFrac));
  const sample = (x: number, y: number) => {
    const i = (y * width + x) * 3;
    const r = rgb[i] ?? 0;
    const g = rgb[i + 1] ?? 0;
    const b = rgb[i + 2] ?? 0;
    const max = Math.max(r, g, b);
    return rgb instanceof Float32Array ? max : max / 255;
  };
  for (let x = 0; x < width; x += 2) {
    let first = -1;
    let second = -1;
    let peak = 0;
    let peakY = -1;
    for (let y = 1; y < band; y++) {
      const v0 = sample(x, y - 1);
      const v1 = sample(x, y);
      if (first < 0 && v0 < 0.06 && v1 >= 0.06) first = y;
      const rise = v1 - v0;
      if (y > 8 && rise > peak) {
        peak = rise;
        peakY = y;
      }
    }
    if (first >= 0) atmospheric.push({ x, y: first, kind: "atmospheric-edge" });
    if (peakY > first + 6 && peak > 0.04) second = peakY;
    if (second >= 0) cloud.push({ x, y: second, kind: "cloud-boundary" });
  }
  return { atmospheric, cloud };
}

export function historicalFrame(): { width: number; height: number } {
  return { width: HISTORICAL_RASTER.width, height: HISTORICAL_RASTER.height };
}
