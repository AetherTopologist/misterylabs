/**
 * CC-R2-C3 Gate C3-C — prescribed finite-region geometries for the volume-integral (DDA) solver.
 * Geometry, constitutive parameters and sources are declared independently. Regions are PRESCRIBED and STATIONARY.
 *
 * Voxelization: cubic lattice, cell centres tested against the shape (rotated by `orient`, a unit quaternion-free
 * 3×3 rotation applied to the sample point). EQUAL-VOLUME RULE: after counting N occupied cells at the trial
 * spacing d0 = extent / nAcross, the spacing is reset to d = (V_exact/N)^{1/3} so that N d³ equals the exact volume;
 * the discretized body is therefore a slightly rescaled staircase of the declared shape (geometry-discretization
 * error, measured separately from linear-system and spatial-resolution error).
 */
import type { Cx } from "./interface";
import type { Lattice, V3 } from "./volumeIntegral";

export type Shape =
  | { kind: "sphere"; r: number }
  | { kind: "ellipsoid"; a: number; b: number; c: number }
  | { kind: "cylinder"; r: number; h: number }
  | { kind: "box"; lx: number; ly: number; lz: number }
  | { kind: "shell"; rOut: number; rIn: number };

export type RegionSpec = {
  shape: Shape;
  /** constant permittivity, or a function of the body-frame position (graded region) */
  eps: Cx | ((p: V3) => Cx);
  /** cells across the largest dimension */
  nAcross: number;
  /** body rotation (rows = body axes in world coordinates); identity if omitted */
  orient?: [V3, V3, V3];
  centre?: V3;
  /** disable the equal-volume rescale (keep d0) */
  exactSpacing?: boolean;
  /** CC-R2-C4: offset of the lattice relative to the body centre, in units of the lattice spacing */
  gridOffset?: V3;
};

export function shapeVolume(s: Shape): number {
  switch (s.kind) {
    case "sphere": return (4 / 3) * Math.PI * s.r ** 3;
    case "ellipsoid": return (4 / 3) * Math.PI * s.a * s.b * s.c;
    case "cylinder": return Math.PI * s.r * s.r * s.h;
    case "box": return s.lx * s.ly * s.lz;
    case "shell": return (4 / 3) * Math.PI * (s.rOut ** 3 - s.rIn ** 3);
  }
}
function extent(s: Shape): number {
  switch (s.kind) {
    case "sphere": return 2 * s.r;
    case "ellipsoid": return 2 * Math.max(s.a, s.b, s.c);
    case "cylinder": return Math.max(2 * s.r, s.h);
    case "box": return Math.max(s.lx, s.ly, s.lz);
    case "shell": return 2 * s.rOut;
  }
}
export function inside(s: Shape, p: V3): boolean {
  const [x, y, z] = p;
  switch (s.kind) {
    case "sphere": return x * x + y * y + z * z <= s.r * s.r;
    case "ellipsoid": return (x / s.a) ** 2 + (y / s.b) ** 2 + (z / s.c) ** 2 <= 1;
    case "cylinder": return x * x + y * y <= s.r * s.r && Math.abs(z) <= s.h / 2;
    case "box": return Math.abs(x) <= s.lx / 2 && Math.abs(y) <= s.ly / 2 && Math.abs(z) <= s.lz / 2;
    case "shell": { const r2 = x * x + y * y + z * z; return r2 <= s.rOut * s.rOut && r2 >= s.rIn * s.rIn; }
  }
}

export function voxelize(spec: RegionSpec): Lattice & { volumeExact: number; d0: number; bodyPos: V3[] } {
  const ext = extent(spec.shape);
  const d0 = ext / spec.nAcross;
  const R = spec.orient ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const half = Math.ceil((ext * Math.sqrt(3)) / 2 / d0) + 1;
  const toBody = (w: V3): V3 => [R[0][0] * w[0] + R[0][1] * w[1] + R[0][2] * w[2], R[1][0] * w[0] + R[1][1] * w[1] + R[1][2] * w[2], R[2][0] * w[0] + R[2][1] * w[1] + R[2][2] * w[2]];
  const cells: [number, number, number][] = [];
  const bodyPos: V3[] = [];
  for (let iz = -half; iz <= half; iz++) for (let iy = -half; iy <= half; iy++) for (let ix = -half; ix <= half; ix++) {
    // cell centres on a half-integer-offset lattice for even counts keeps the body centred
    const h = 0.5 * (spec.nAcross % 2 === 0 ? 1 : 0), g = spec.gridOffset ?? [0, 0, 0];
    const w: V3 = [(ix + h + g[0]) * d0, (iy + h + g[1]) * d0, (iz + h + g[2]) * d0];
    const b = toBody(w);
    if (inside(spec.shape, b)) { cells.push([ix, iy, iz]); bodyPos.push(b); }
  }
  const N = cells.length;
  const V = shapeVolume(spec.shape);
  const d = spec.exactSpacing ? d0 : Math.cbrt(V / N);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const c of cells) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], c[a]); mx[a] = Math.max(mx[a], c[a]); }
  const idx = new Int32Array(3 * N);
  cells.forEach((c, j) => { for (let a = 0; a < 3; a++) idx[3 * j + a] = c[a] - mn[a]; });
  const off = 0.5 * (spec.nAcross % 2 === 0 ? 1 : 0);
  const cen = spec.centre ?? [0, 0, 0];
  const go = spec.gridOffset ?? [0, 0, 0];
  const origin: V3 = [cen[0] + (mn[0] + off + go[0]) * d, cen[1] + (mn[1] + off + go[1]) * d, cen[2] + (mn[2] + off + go[2]) * d];
  const eps = bodyPos.map((b) => (typeof spec.eps === "function" ? spec.eps(b.map((v) => (v * d) / d0) as V3) : spec.eps));
  return { d, n: [mx[0] - mn[0] + 1, mx[1] - mn[1] + 1, mx[2] - mn[2] + 1], idx, eps, origin, volumeExact: V, d0, bodyPos };
}
