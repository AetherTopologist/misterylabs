/**
 * CC-R2-C1 comparison diagnostics: identical source fixtures evaluated in vacuum and in prescribed
 * homogeneous media (immersed.ts). Read-only. Nothing here modifies the engine, the default kernel or any
 * topology diagnostic; the existing vacuum diagnostics are not assumed to transfer unchanged.
 */
import { MU0, R_MIN, type Dipole, type Vec } from "./fields.ts";
import { DEFAULT_ORBIT_PLAN, qDecompose, resolvedRingSpectrum, suggestN, dominantHarmonics, type Axes } from "./harmonics.ts";
import { drude, ituDryRefractivity, nuFromMobility, N_MU_HUMID_1P5, N_MU_SOURCE, KB } from "./medium.ts";
import {
  IMMERSED_BANNER,
  SOURCE_MODEL_TEXT,
  absorbedDensity,
  bOf,
  fieldInMedium,
  immersedSampler,
  poyntingAvg,
  wave,
  type CV,
  type HomogeneousMedium,
  type ImmersedField,
  type Wave,
} from "./immersed.ts";

export { IMMERSED_BANNER, SOURCE_MODEL_TEXT };

const TAU = 2 * Math.PI;

export type ImmersedMediumId = "vacuum" | "dry-air" | "lossless-dielectric" | "absorbing" | "drude-dry" | "drude-humid";
export const IMMERSED_MEDIA: { id: ImmersedMediumId; label: string }[] = [
  { id: "vacuum", label: "Vacuum (ε_r = 1)" },
  { id: "dry-air", label: "Neutral dry air, sea level (ITU-R P.453, lossless)" },
  { id: "lossless-dielectric", label: "Prescribed lossless dielectric ε_r = 4" },
  { id: "absorbing", label: "Prescribed absorbing medium ε_r = 2.25 − 0.25j" },
  { id: "drude-dry", label: "Provisional dry-air Drude (prescribed n_e)" },
  { id: "drude-humid", label: "Provisional humid-air Drude (1.5 % H₂O, prescribed n_e)" },
];
export const DEFAULT_IMMERSED_NE = 1e15;

/** Builds the comparison medium. n_e is always a declared input, never a TRIAD output. */
export function immersedMedium(id: ImmersedMediumId, freqHz: number, ne: number = DEFAULT_IMMERSED_NE): HomogeneousMedium {
  const omega = TAU * freqHz;
  const T = 288.15;
  const p = 101325;
  const N = p / (KB * T);
  const bg = ituDryRefractivity(p, T).epsBg;
  const mk = (epsR: { re: number; im: number }, label: string, provenance: string): HomogeneousMedium => ({ id, label, epsR, muR: 1, provenance });
  switch (id) {
    case "vacuum":
      return mk({ re: 1, im: 0 }, "Vacuum", "exact");
    case "dry-air":
      return mk({ re: bg, im: 0 }, "Neutral dry air (SL)", `ITU-R P.453 dry term at 288.15 K, 101 325 Pa: ε_r = ${bg.toFixed(6)}. Neutral absorption not modelled.`);
    case "lossless-dielectric":
      return mk({ re: 4, im: 0 }, "Lossless dielectric ε_r = 4", "Prescribed analytic reference (not air).");
    case "absorbing":
      return mk({ re: 2.25, im: -0.25 }, "Absorbing ε_r = 2.25 − 0.25j", "Prescribed analytic reference (not air).");
    case "drude-dry": {
      const eps = drude(ne, nuFromMobility(N), omega, bg).eps!;
      return mk(eps, `Dry-air Drude, n_e = ${ne.toExponential(1)} m⁻³`, `PROVISIONAL: ν from ${N_MU_SOURCE} (dry, 294 K, abstract-level verification); n_e PRESCRIBED, not generated; ε_bg ITU-R P.453.`);
    }
    case "drude-humid": {
      const eps = drude(ne, nuFromMobility(N, N_MU_HUMID_1P5), omega, bg).eps!;
      return mk(eps, `Humid-air Drude, n_e = ${ne.toExponential(1)} m⁻³`, `PROVISIONAL: ν from ${N_MU_SOURCE} (1.5 % H₂O point); n_e PRESCRIBED, not generated; ε_bg = dry ITU term (water-vapour refractivity omitted).`);
    }
  }
}

// ---------------------------------------------------------------- point metrics
export type PointMetrics = {
  invalid: boolean;
  eAbs: number;
  hAbs: number;
  /** arg of Ẽ·ĉ for the declared reference direction ĉ (rad). */
  phase: number;
  /** Degree of linear polarization |Ẽ·Ẽ|/|Ẽ|² (1 linear, 0 circular). */
  linear: number;
  S: Vec;
  pAbs: number;
};

export function pointMetrics(f: ImmersedField, freqHz: number, m: HomogeneousMedium, ref: Vec): PointMetrics {
  if (f.invalid) return { invalid: true, eAbs: NaN, hAbs: NaN, phase: NaN, linear: NaN, S: { x: NaN, y: NaN, z: NaN }, pAbs: NaN };
  const E = f.E;
  const e2 = E.xr ** 2 + E.xi ** 2 + E.yr ** 2 + E.yi ** 2 + E.zr ** 2 + E.zi ** 2;
  const h2 = f.H.xr ** 2 + f.H.xi ** 2 + f.H.yr ** 2 + f.H.yi ** 2 + f.H.zr ** 2 + f.H.zi ** 2;
  const cr = E.xr * ref.x + E.yr * ref.y + E.zr * ref.z;
  const ci = E.xi * ref.x + E.yi * ref.y + E.zi * ref.z;
  // Ẽ·Ẽ (no conjugate)
  const eeR = E.xr ** 2 - E.xi ** 2 + E.yr ** 2 - E.yi ** 2 + E.zr ** 2 - E.zi ** 2;
  const eeI = 2 * (E.xr * E.xi + E.yr * E.yi + E.zr * E.zi);
  return { invalid: false, eAbs: Math.sqrt(e2), hAbs: Math.sqrt(h2), phase: Math.atan2(ci, cr), linear: e2 > 0 ? Math.hypot(eeR, eeI) / e2 : NaN, S: poyntingAvg(f), pAbs: absorbedDensity(f, freqHz, m) };
}

// ---------------------------------------------------------------- slice for the Bureau view
export type SliceSet = {
  n: number;
  span: number;
  eAbs: Float64Array;
  hAbs: Float64Array;
  phase: Float64Array;
  /** in-plane ⟨S⟩ components along e1, e2 (W/m²) and |⟨S⟩| */
  s1: Float64Array;
  s2: Float64Array;
  sAbs: Float64Array;
  pAbs: Float64Array;
  invalid: Uint8Array;
};

/** n × n grid in the orbit plane (half-width span/2 about the formation origin). Phase reference ĉ = orbit normal. */
export function immersedSlice(dipoles: Dipole[], freqHz: number, m: HomogeneousMedium, axes: Axes, span: number, n: number, w?: Wave): SliceSet {
  const ww = w ?? wave(freqHz, m);
  const out: SliceSet = {
    n,
    span,
    eAbs: new Float64Array(n * n),
    hAbs: new Float64Array(n * n),
    phase: new Float64Array(n * n),
    s1: new Float64Array(n * n),
    s2: new Float64Array(n * n),
    sAbs: new Float64Array(n * n),
    pAbs: new Float64Array(n * n),
    invalid: new Uint8Array(n * n),
  };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - 0.5) * span;
      const v = (j / (n - 1) - 0.5) * span;
      const p = { x: axes.origin.x + axes.e1.x * u + axes.e2.x * v, y: axes.origin.y + axes.e1.y * u + axes.e2.y * v, z: axes.origin.z + axes.e1.z * u + axes.e2.z * v };
      const k = j * n + i;
      const f = fieldInMedium(dipoles, p, freqHz, m, { wave: ww });
      if (f.invalid) {
        out.invalid[k] = 1;
        continue;
      }
      const pm = pointMetrics(f, freqHz, m, axes.n);
      out.eAbs[k] = pm.eAbs;
      out.hAbs[k] = pm.hAbs;
      out.phase[k] = pm.phase;
      out.s1[k] = pm.S.x * axes.e1.x + pm.S.y * axes.e1.y + pm.S.z * axes.e1.z;
      out.s2[k] = pm.S.x * axes.e2.x + pm.S.y * axes.e2.y + pm.S.z * axes.e2.z;
      out.sAbs[k] = Math.hypot(pm.S.x, pm.S.y, pm.S.z);
      out.pAbs[k] = pm.pAbs;
    }
  }
  return out;
}

// ---------------------------------------------------------------- null search (generic, medium-aware)
export type NullKindC1 = "amplitude" | "instantaneous";
export type NullHitC1 = {
  p: Vec;
  /** |B| / median |B| on the search grid (the CC-R1A criterion). */
  ratio: number;
  /** |Σ_i B_i| / Σ_i |B̃_i|: cancellation between sources, independent of overall attenuation. */
  cancellation: number;
  /** ratio < 0.02 (CC-R1A threshold; conflates attenuation with cancellation in lossy media). */
  verified: boolean;
  /** cancellation < 0.02 and the hit is interior to the search box. */
  interference: boolean;
  distanceToSource: number;
};

const live = (ds: Dipole[]) => ds.filter((d) => !d.dark && d.pAmp > 0);
const nearest = (p: Vec, ds: Dipole[]) => Math.min(Infinity, ...live(ds).map((d) => Math.hypot(p.x - d.x, p.y - d.y, p.z - d.z)));

/**
 * Local minima of |B̃| (cycle-persistent amplitude) or |Re(B̃ e^{jφ})| (instantaneous at φ) in the box used by
 * topology.searchNulls (half-width 1.2R in plane, half-thickness 0.45R), refined by a shrinking-step pattern
 * search CONFINED to the box. Each hit carries the CC-R1A median ratio and a cancellation ratio.
 */
export function nullSearchC1(dipoles: Dipole[], freqHz: number, m: HomogeneousMedium, axes: Axes, radius: number, kind: NullKindC1, phase = 0, n = 9, halo = R_MIN * 1.75): { hits: NullHitC1[]; scale: number } {
  const w = wave(freqHz, m);
  const ls = live(dipoles);
  const c = Math.cos(phase);
  const s = Math.sin(phase);
  const half = radius * 1.2;
  const thick = radius * 0.45;
  const local = (p: Vec) => {
    const d = { x: p.x - axes.origin.x, y: p.y - axes.origin.y, z: p.z - axes.origin.z };
    return { u: d.x * axes.e1.x + d.y * axes.e1.y + d.z * axes.e1.z, v: d.x * axes.e2.x + d.y * axes.e2.y + d.z * axes.e2.z, w: d.x * axes.n.x + d.y * axes.n.y + d.z * axes.n.z };
  };
  const inside = (p: Vec) => {
    const l = local(p);
    return Math.abs(l.u) <= half && Math.abs(l.v) <= half && Math.abs(l.w) <= thick;
  };
  const mag = (B: CV) => (kind === "amplitude" ? Math.sqrt(B.xr ** 2 + B.xi ** 2 + B.yr ** 2 + B.yi ** 2 + B.zr ** 2 + B.zi ** 2) : Math.hypot(B.xr * c - B.xi * s, B.yr * c - B.yi * s, B.zr * c - B.zi * s));
  const val = (p: Vec): number => {
    if (!inside(p) || nearest(p, dipoles) < halo) return Infinity;
    const f = fieldInMedium(dipoles, p, freqHz, m, { wave: w });
    return f.invalid ? Infinity : mag(bOf(f, m));
  };
  const cancellation = (p: Vec) => {
    let sum = 0;
    for (const d of ls) {
      const f = fieldInMedium([d], p, freqHz, m, { wave: w });
      const B = bOf(f, m);
      sum += Math.sqrt(B.xr ** 2 + B.xi ** 2 + B.yr ** 2 + B.yi ** 2 + B.zr ** 2 + B.zi ** 2);
    }
    return sum > 0 ? val(p) / sum : Infinity;
  };
  const at = (u: number, v: number, ww: number): Vec => ({
    x: axes.origin.x + axes.e1.x * u + axes.e2.x * v + axes.n.x * ww,
    y: axes.origin.y + axes.e1.y * u + axes.e2.y * v + axes.n.y * ww,
    z: axes.origin.z + axes.e1.z * u + axes.e2.z * v + axes.n.z * ww,
  });
  const grid: { p: Vec; b: number }[] = [];
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const p = at((i / (n - 1) - 0.5) * 2 * half, (j / (n - 1) - 0.5) * 2 * half, (k / (n - 1) - 0.5) * 2 * thick);
    grid.push({ p, b: val(p) });
  }
  const fin = grid.map((g) => g.b).filter(Number.isFinite).sort((a, b) => a - b);
  const scale = fin.length ? fin[fin.length >> 1] : 0;
  const idx = (i: number, j: number, k: number) => (k * n + j) * n + i;
  const seeds: Vec[] = [{ ...axes.origin }];
  for (let k = 1; k < n - 1; k++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
    const g = grid[idx(i, j, k)];
    if (!Number.isFinite(g.b)) continue;
    const nb = [idx(i - 1, j, k), idx(i + 1, j, k), idx(i, j - 1, k), idx(i, j + 1, k), idx(i, j, k - 1), idx(i, j, k + 1)];
    if (nb.every((q) => !(grid[q].b < g.b)) && scale > 0 && g.b / scale < 0.2) seeds.push(g.p);
  }
  const cell = (2 * half) / (n - 1);
  const hits: NullHitC1[] = [];
  for (const seed of seeds) {
    let p = { ...seed };
    let b = val(p);
    if (!Number.isFinite(b)) continue;
    let step = cell / 2;
    while (step > 1e-3) {
      let moved = false;
      for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const q = { x: p.x + d[0] * step, y: p.y + d[1] * step, z: p.z + d[2] * step };
        const bq = val(q);
        if (bq < b) {
          p = q;
          b = bq;
          moved = true;
        }
      }
      if (!moved) step *= 0.5;
    }
    const ratio = scale > 0 ? b / scale : Infinity;
    if (!(ratio < 0.2)) continue;
    if (hits.some((h) => Math.hypot(h.p.x - p.x, h.p.y - p.y, h.p.z - p.z) < 0.5)) continue;
    const l = local(p);
    const interior = Math.abs(l.u) < half - 1e-2 && Math.abs(l.v) < half - 1e-2 && Math.abs(l.w) < thick - 1e-2;
    const cr = cancellation(p);
    hits.push({ p, ratio, cancellation: cr, verified: ratio < 0.02, interference: interior && cr < 0.02, distanceToSource: nearest(p, dipoles) });
  }
  hits.sort((a, b) => a.cancellation - b.cancellation);
  return { hits, scale };
}

// ---------------------------------------------------------------- symmetry and harmonic content
export function symmetryAndHarmonics(dipoles: Dipole[], freqHz: number, m: HomogeneousMedium, axes: Axes, radius: number) {
  const sampler = immersedSampler(dipoles, freqHz, m);
  const q = qDecompose(sampler, axes, radius, dipoles, DEFAULT_ORBIT_PLAN);
  const N = suggestN(freqHz, radius, 0.7, 1 << 13);
  const ring = resolvedRingSpectrum(sampler, axes, radius, { rho: 0.7, z: 0 }, N, DEFAULT_ORBIT_PLAN.halo, dipoles);
  return { q, ring, topB: dominantHarmonics(ring.B, 5), topE: dominantHarmonics(ring.E, 5) };
}

export const MU0_EXPORT = MU0;
export { bOf };
